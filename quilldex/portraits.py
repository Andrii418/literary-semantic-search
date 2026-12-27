import json
import re
import time
import unicodedata
from itertools import batched
from pathlib import Path
from urllib.parse import quote, urlencode

import httpx
import numpy as np
from PIL import Image, ImageFilter

from quilldex.library import fetch

SOURCES = Path(__file__).with_name("portraits.json")
COMMONS = "https://commons.wikimedia.org"
WORKING = (480, 600)
SIZE = (192, 240)
QUALITY = 62
COLORS = ("#152845", "#3a5a88", "#a9bfdd", "#f7f4ea")
STEPS = (0.02, 0.32, 0.68, 0.97)
BRIGHTNESS = 0.66


def slug(name: str) -> str:
    plain = unicodedata.normalize("NFD", name.lower().replace("ł", "l"))
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"[\u0300-\u036f]", "", plain)).strip("-")


def ellipse(across: float, down: float, wide: float, tall: float) -> np.ndarray:
    rows, columns = np.mgrid[0 : WORKING[1], 0 : WORKING[0]]
    x = ((columns + 0.5) / WORKING[0] - across) / wide
    y = ((rows + 0.5) / WORKING[1] - down) / tall
    return x * x + y * y < 1


def cropped(image: Image.Image, crop: list[float]) -> Image.Image:
    layers = image.convert("RGBA")
    paper = Image.new("RGBA", layers.size, "white")
    paper.alpha_composite(layers)
    left, top, width = crop[0] * image.width, crop[1] * image.height, crop[2] * image.width
    height = min(width * WORKING[1] / WORKING[0], image.height - top)
    box = tuple(round(value) for value in (left, top, left + width, top + height))
    return paper.convert("L").crop(box).resize(WORKING, Image.Resampling.LANCZOS)


def evened(image: Image.Image) -> np.ndarray:
    def values(picture: Image.Image) -> np.ndarray:
        return np.asarray(picture, dtype=np.float32) / 255

    face = ellipse(0.5, 0.43, 0.2, 0.2)
    light = values(image.filter(ImageFilter.GaussianBlur(110)))
    tones = values(image.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1.2)))
    tones = tones - 0.45 * (light - light[face].mean())
    low, high = np.percentile(tones[ellipse(0.5, 0.5, 0.5, 0.5)], (3, 97))
    tones = np.clip((tones - low) / max(high - low, 0.05), 0, 1)
    middle = np.clip(np.median(tones[face]), 0.2, 0.9)
    return tones ** np.clip(np.log(BRIGHTNESS) / np.log(middle), 0.45, 1.7)


def colored(tones: np.ndarray) -> Image.Image:
    colors = [[int(color[place : place + 2], 16) for color in COLORS] for place in (1, 3, 5)]
    layers = [np.interp(tones, STEPS, channel) for channel in colors]
    return Image.fromarray(np.dstack(layers).round().astype(np.uint8))


def portrait(image: Image.Image, crop: list[float]) -> Image.Image:
    return colored(evened(cropped(image, crop))).resize(SIZE, Image.Resampling.LANCZOS)


def client(contact: str) -> httpx.Client:
    if not contact:
        raise SystemExit("Wikimedia Commons asks for contact details: add --contact E-MAIL-OR-WEBSITE")
    agent = f"portrait-list/1.0 ({contact})"
    return httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": agent})


def addresses(web: httpx.Client, files: list[str], width: int) -> dict[str, str]:
    query = {
        "action": "query",
        "format": "json",
        "formatversion": 2,
        "prop": "imageinfo",
        "iiprop": "url",
        "iiurlwidth": width,
        "titles": "|".join(f"File:{file}" for file in files),
    }
    answer = fetch(web, f"{COMMONS}/w/api.php?{urlencode(query)}")
    if answer is None:
        raise RuntimeError("Wikimedia Commons does not answer")
    found = answer.json()["query"]
    asked = {item["to"]: item["from"] for item in found.get("normalized", [])}
    return {
        asked.get(page["title"], page["title"]).removeprefix("File:"): page["imageinfo"][0]["thumburl"]
        for page in found["pages"]
        if "imageinfo" in page
    }


def download(sources: list[dict], folder: Path, contact: str) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    missing = [source for source in sources if not (folder / slug(source["author"])).exists()]
    if not missing:
        return
    with client(contact) as web:
        for width in sorted({source["width"] for source in missing}):
            for part in batched((source for source in missing if source["width"] == width), 50):
                found = addresses(web, [source["file"] for source in part], width)
                for source in part:
                    answer = fetch(web, found[source["file"]])
                    if answer is None:
                        raise RuntimeError(f"no picture for {source['author']}")
                    (folder / slug(source["author"])).write_bytes(answer.content)
                    time.sleep(0.5)


def credits(sources: list[dict]) -> str:
    lines = [
        "# Portraits",
        "",
        "The portraits of authors come from [Wikimedia Commons](https://commons.wikimedia.org/). All of them",
        "are in the public domain. For this website they were cropped and recoloured.",
        "",
        "| Author | Creator | Date | Source |",
        "|---|---|---|---|",
    ]
    for source in sorted(sources, key=lambda source: slug(source["author"])):
        page = f"{COMMONS}/wiki/File:{quote(source['file'].replace(' ', '_'), safe=',')}"
        lines.append(f"| {source['author']} | {source['creator']} | {source['date']} | [file]({page}) |")
    return "\n".join(lines) + "\n"


def build(downloads: Path, pictures: Path, terms: Path, contact: str) -> dict[str, int]:
    sources = json.loads(SOURCES.read_text(encoding="utf-8"))
    download(sources, downloads, contact)
    pictures.mkdir(parents=True, exist_ok=True)
    total = 0
    for source in sources:
        name = slug(source["author"])
        with Image.open(downloads / name) as image:
            path = pictures / f"{name}.webp"
            portrait(image, source["crop"]).save(path, quality=QUALITY, method=6)
        total += path.stat().st_size
    terms.write_text(credits(sources), encoding="utf-8", newline="\n")
    return {"portraits": len(sources), "bytes": total}
