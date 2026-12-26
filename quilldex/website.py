import gzip
import hashlib
import json
import re
from array import array
from collections.abc import Iterable
from pathlib import Path
from typing import TYPE_CHECKING

import numpy as np

from quilldex.keywords import STEM, words
from quilldex.store import Store
from quilldex.vocabulary import chunks

if TYPE_CHECKING:
    from quilldex.compress import Index

CHUNK = 64
SHARDS = 4096
PART = 40_000_000
COMMON = 40000
SEPARATOR = "\u001e"
UNNAMED = ("nieznany", "autor nieznany")
EPOCHS = (
    "Starożytność",
    "Średniowiecze",
    "Renesans",
    "Barok",
    "Oświecenie",
    "Romantyzm",
    "Pozytywizm",
    "Modernizm",
    "Dwudziestolecie międzywojenne",
    "Współczesność",
)


def epoch_of(name: str) -> str:
    text = name.lower().replace("wspołczesność", "współczesność")
    return ", ".join(epoch for epoch in EPOCHS if epoch.lower() in text)


def licence_of(rights: str) -> str:
    text = rights.lower()
    if text.startswith("domena publiczna"):
        return "domena publiczna"
    if "wolnej sztuki" in text or "artlibre" in text:
        return "Licencja Wolnej Sztuki 1.3"
    version = re.search(r"\d\.\d", text)
    kind = "BY-SA" if "tych samych" in text or "by-sa" in text or "sharealike" in text else "BY"
    return f"CC {kind} {version.group() if version else ''}".strip()


def shard_of(term: str, shards: int = SHARDS) -> int:
    value = 2166136261
    for byte in term.encode("utf-8"):
        value = ((value ^ byte) * 16777619) & 0xFFFFFFFF
    return value % shards


def varints(numbers: np.ndarray) -> bytes:
    steps = np.diff(numbers, prepend=0).astype(np.uint32)
    columns = [((steps >> (7 * place)) & 127).astype(np.uint8) for place in range(5)]
    needed = [np.ones(len(steps), dtype=bool)] + [steps >= (1 << (7 * place)) for place in range(1, 5)]
    table = np.stack(columns, axis=1)
    keep = np.stack(needed, axis=1)
    more = np.concatenate([keep[:, 1:], np.zeros((len(steps), 1), dtype=bool)], axis=1)
    return (table | (more.astype(np.uint8) << 7))[keep].tobytes()


def write_pack(blocks: Iterable[bytes], folder: Path, name: str, size: int = PART) -> None:
    parts, table = [bytearray()], []
    for block in blocks:
        if parts[-1] and len(parts[-1]) + len(block) > size:
            parts.append(bytearray())
        table.append((len(parts) - 1, len(parts[-1]), len(block)))
        parts[-1] += block
    for number, part in enumerate(parts):
        (folder / f"{name}-{number}.bin").write_bytes(part)
    np.array(table, dtype=np.uint32).tofile(folder / f"{name}-table.bin")


def shard_content(entries: list[tuple[str, array]]) -> bytes:
    head, body = [len(entries).to_bytes(2, "little")], []
    for term, places in sorted(entries):
        name, data = term.encode("utf-8"), varints(np.array(places, dtype=np.int64))
        head.append(bytes([len(name)]) + name)
        head.append(len(places).to_bytes(4, "little") + len(data).to_bytes(4, "little"))
        body.append(data)
    return b"".join(head + body)


def write_words(texts: Iterable[str], folder: Path) -> np.ndarray:
    numbers: dict[str, array] = {}
    lengths = []
    for number, text in enumerate(texts):
        found = words(text)
        lengths.append(min(255, len(found)))
        for term in {word[:STEM] for word in found}:
            if term not in numbers:
                numbers[term] = array("I")
            numbers[term].append(number)
    shards: list[list[tuple[str, array]]] = [[] for _ in range(SHARDS)]
    for term, places in numbers.items():
        if len(places) <= COMMON:
            shards[shard_of(term)].append((term, places))
    write_pack(map(shard_content, shards), folder, "words")
    return np.array(lengths, dtype=np.uint8)


def write_texts(texts: Iterable[str], folder: Path) -> None:
    groups = (SEPARATOR.join(block).encode("utf-8") for block in chunks(texts, CHUNK))
    write_pack((gzip.compress(content, 9, mtime=0) for content in groups), folder, "texts")


def catalogue(store: Store, numbers: np.ndarray, themes: list[str], english: dict[str, str]) -> dict:
    owners, counts = np.unique(store.work[numbers], return_counts=True)
    works = []
    for owner, count in zip(owners, counts, strict=True):
        work = store.works[owner]
        works.append(
            {
                "slug": work["slug"],
                "title": work["title"],
                "authors": [name for name in work["authors"] if name.lower() not in UNNAMED],
                "epoch": epoch_of(work["epoch"]),
                "genre": work["genre"],
                "licence": licence_of(work["rights"]),
                "school": work["school"],
                "passages": int(count),
                "headings": work["headings"],
            }
        )
    return {"works": works, "themes": [{"pl": name, "en": english.get(name, name)} for name in themes]}


def write_places(
    store: Store, numbers: np.ndarray, marked: list[np.ndarray], lengths: np.ndarray, target: Path
) -> None:
    counts = np.array([len(found) for found in marked], dtype=np.uint8)
    values = np.concatenate(marked).astype(np.uint16)
    sections = np.minimum(store.section[numbers], 65535).astype(np.uint16)
    target.write_bytes(sections.tobytes() + values.tobytes() + counts.tobytes() + lengths.tobytes())


def write_index(index: "Index", folder: Path) -> None:
    index.rough.codes.T.tofile(folder / "codes.bin")
    index.fine.codes.tofile(folder / "details.bin")
    centroids = index.rough.centroids.tobytes() + index.fine.centroids.tobytes()
    (folder / "centroids.bin").write_bytes(centroids)
    (folder / "means.bin").write_bytes(index.scales.tobytes() + index.means.tobytes())


def write_themes(vectors: np.ndarray, target: Path) -> None:
    np.round(vectors / np.abs(vectors).max() * 127).astype(np.int8).tofile(target)


def write_manifest(folder: Path, numbers: dict[str, int]) -> dict:
    names = {
        "model": "model.onnx",
        "vocabulary": "vocabulary.json",
        "catalogue": "catalogue.json",
        "codes": "codes.bin",
        "centroids": "centroids.bin",
        "means": "means.bin",
        "places": "places.bin",
        "themes": "themes.bin",
        "texts": "texts-table.bin",
        "words": "words-table.bin",
    }
    digest = hashlib.sha256()
    for name in names.values():
        digest.update((folder / name).read_bytes())
    files = {key: {"path": name, "bytes": (folder / name).stat().st_size} for key, name in names.items()}
    manifest = {
        "version": digest.hexdigest()[:12],
        **numbers,
        "chunk": CHUNK,
        "shards": SHARDS,
        "files": files,
    }
    (folder / "manifest.json").write_text(json.dumps(manifest, indent=1), encoding="utf-8", newline="\n")
    return manifest


def write_vocabulary(tokenizer: Path, target: Path) -> None:
    pieces = json.loads(tokenizer.read_text(encoding="utf-8"))["model"]["vocab"]
    content = {"pieces": [piece for piece, _ in pieces], "scores": [round(score, 5) for _, score in pieces]}
    target.write_text(json.dumps(content, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def cleared(folder: Path) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    for name in ("texts", "words"):
        for path in folder.glob(f"{name}-*.bin"):
            path.unlink()
    return folder
