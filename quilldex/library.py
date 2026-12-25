import json
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import httpx

SITE = "https://wolnelektury.pl"
SCHOOL_COLLECTIONS = ("lektury",)
BASE_MODEL = "sdadas/mmlw-retrieval-e5-small"


def client() -> httpx.Client:
    return httpx.Client(
        timeout=40,
        follow_redirects=True,
        headers={"User-Agent": "quilldex/1.0"},
        limits=httpx.Limits(max_connections=5),
    )


def absolute(address: str) -> str:
    return address if address.startswith("http") else SITE + address


def slug_of(address: str) -> str:
    return address.rstrip("/").rsplit("/", 1)[-1]


def fetch(web: httpx.Client, address: str, attempts: int = 4) -> httpx.Response | None:
    for attempt in range(attempts):
        try:
            answer = web.get(address)
        except httpx.HTTPError:
            time.sleep(2 * (attempt + 1))
            continue
        if answer.status_code == 404:
            return None
        if answer.status_code == 200:
            return answer
        time.sleep(3 * (attempt + 1))
    return None


def download_catalogue(web: httpx.Client, folder: Path) -> list[dict]:
    books = web.get(f"{SITE}/api/books/").raise_for_status().json()
    entries = [
        {
            "slug": slug_of(book["href"]),
            "title": book["title"],
            "author": book.get("author", ""),
            "epoch": book.get("epoch", ""),
            "genre": book.get("genre", ""),
            "kind": book.get("kind", ""),
            "url": book.get("url", ""),
        }
        for book in books
    ]
    (folder / "catalogue.json").write_text(
        json.dumps(entries, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    return entries


def download_school_list(web: httpx.Client, folder: Path) -> list[str]:
    slugs: set[str] = set()
    for collection in web.get(f"{SITE}/api/collections/").raise_for_status().json():
        if not collection["title"].lower().startswith(SCHOOL_COLLECTIONS):
            continue
        content = fetch(web, absolute(collection["href"]))
        if content is None:
            continue
        for book in content.json().get("books", []):
            slugs.add(slug_of(book["href"]))
    (folder / "school.json").write_text(json.dumps(sorted(slugs), indent=1), encoding="utf-8")
    return sorted(slugs)


def download_books(folder: Path, workers: int = 5) -> dict[str, int]:
    books = folder / "books"
    books.mkdir(parents=True, exist_ok=True)
    counts = {"saved": 0, "present": 0, "missing": 0}
    with client() as web:
        entries = download_catalogue(web, folder)
        download_school_list(web, folder)

        def save(entry: dict) -> str:
            target = books / f"{entry['slug']}.xml"
            if target.exists() and target.stat().st_size > 0:
                return "present"
            answer = fetch(web, f"{SITE}/media/book/xml/{entry['slug']}.xml")
            if answer is None:
                return "missing"
            target.write_bytes(answer.content)
            return "saved"

        with ThreadPoolExecutor(workers) as pool:
            for number, outcome in enumerate(pool.map(save, entries), start=1):
                counts[outcome] += 1
                if number % 500 == 0:
                    print(number, len(entries), counts, flush=True)
    return counts


def download_model(folder: Path) -> None:
    from huggingface_hub import snapshot_download

    snapshot_download(BASE_MODEL, local_dir=folder, allow_patterns=["*.json", "*.safetensors"])
