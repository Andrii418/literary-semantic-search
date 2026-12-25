import itertools
import json
import re
from collections.abc import Iterator
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

from quilldex.markup import Unit, Work, read_work

LONGEST = 420
ENOUGH = 230
SHORTEST = 40
VERSE_LINES = 8
THEME_LIMIT = 2500
FACTUAL_GENRES = {
    "akt",
    "artykuł",
    "dokument",
    "encyklopedia",
    "esej",
    "felieton",
    "kronika",
    "list",
    "listy",
    "manifest",
    "odczyt",
    "odezwa",
    "pamiętnik",
    "poradnik",
    "praca",
    "publicystyka",
    "reportaż",
    "rozprawa",
    "traktat",
}
FREE_LICENCES = ("licencja wolnej sztuki", "artlibre", "creative commons", "creativecommons", "cc by")
CLOSED_LICENCES = ("nc", "nd", "niekomercyjne", "bez utworów zależnych", "użycie niekomercyjne")
SENTENCE_END = re.compile(r"(?<=[.!?…])([”»)]*)\s+(?=[„«(—–]?\s?[A-ZĄĆĘŁŃÓŚŹŻ])")
ABBREVIATIONS = re.compile(
    r"(?:\b(?:p|pp|św|np|r|w|ks|dr|prof|im|ul|tj|tzw|por|zob|str|t|nr|gen|kpt|hr|jw|JW|ww|wyd|red|m\.in|[A-ZŁŚŻ]))\.$"
)


@dataclass
class Atom:
    text: str
    unit: int
    start: int
    end: int
    verse: bool


@dataclass
class Passage:
    text: str
    start: int
    end: int
    section: int
    themes: list[str] = field(default_factory=list)
    notes: list[tuple[int, str, str]] = field(default_factory=list)


def sentences(text: str) -> list[tuple[int, int]]:
    cuts = [0]
    for match in SENTENCE_END.finditer(text):
        if not ABBREVIATIONS.search(text[max(0, match.start() - 8) : match.start()]):
            cuts.append(match.end())
    cuts.append(len(text))
    return [(a, b) for a, b in itertools.pairwise(cuts) if text[a:b].strip()]


def clauses(text: str, start: int, end: int) -> list[tuple[int, int]]:
    parts, at = [], start
    while end - at > LONGEST:
        window = text[at : at + LONGEST]
        cut = max(window.rfind(mark) for mark in ("; ", ", ", " — ", ": "))
        cut = cut + 2 if cut > ENOUGH // 2 else window.rfind(" ") + 1 or LONGEST
        parts.append((at, at + cut))
        at += cut
    parts.append((at, end))
    return parts


def prose_ranges(text: str) -> list[tuple[int, int]]:
    if len(text) <= LONGEST:
        return [(0, len(text))]
    pieces = [part for a, b in sentences(text) for part in clauses(text, a, b)]
    ranges, start, end = [], pieces[0][0], pieces[0][1]
    for a, b in pieces[1:]:
        if b - start > LONGEST or end - start >= ENOUGH:
            ranges.append((start, end))
            start = a
        end = b
    ranges.append((start, end))
    if len(ranges) > 1 and ranges[-1][1] - ranges[-1][0] < SHORTEST * 2:
        (a, _), (_, b) = ranges[-2], ranges[-1]
        ranges[-2:] = [(a, b)]
    return ranges


def verse_ranges(text: str) -> list[tuple[int, int]]:
    starts = [0, *(match.end() for match in re.finditer(r"\n", text))]
    if len(starts) <= VERSE_LINES + 4 and len(text) <= LONGEST + 80:
        return [(0, len(text))]
    ranges, first = [], 0
    while first < len(starts):
        left = len(starts) - first
        size = left if left <= VERSE_LINES + 3 else VERSE_LINES
        if size == VERSE_LINES:
            for option in (8, 9, 7, 10, 6):
                line_end = starts[first + option] - 1 if first + option < len(starts) else len(text)
                if text[:line_end].rstrip("”» ").endswith((".", "!", "?", "…")):
                    size = option
                    break
        end = starts[first + size] - 1 if first + size < len(starts) else len(text)
        while end - starts[first] > LONGEST + 80 and size > 1:
            size -= 1
            end = starts[first + size] - 1
        ranges.append((starts[first], end))
        first += size
    return ranges


def spoken(name: str) -> str:
    return name if not name.isupper() else name.title()


def atoms(units: list[Unit]) -> Iterator[Atom]:
    speaker, section = "", -1
    for number, unit in enumerate(units):
        if unit.section != section:
            speaker, section = "", unit.section
        for order, (a, b) in enumerate(verse_ranges(unit.text) if unit.verse else prose_ranges(unit.text)):
            text = unit.text[a:b].strip()
            if order == 0 and unit.speaker and unit.speaker != speaker:
                text = f"{spoken(unit.speaker)}: {text}"
            yield Atom(text, number, a, b, unit.verse)
        speaker = unit.speaker


def readable(text: str) -> bool:
    if len(text) < SHORTEST or ("rękopis" in text and "[" in text):
        return False
    letters = sum(char.isalpha() for char in text)
    digits = sum(char.isdigit() for char in text)
    return letters >= 0.6 * len(text) and digits <= 0.04 * len(text)


def split_work(work: Work) -> list[Passage]:
    offsets, total = [], 0
    for unit in work.units:
        offsets.append(total)
        total += len(unit.text) + 1
    offsets.append(total)
    passages: list[Passage] = []
    group: list[Atom] = []

    def size() -> int:
        return sum(len(atom.text) + 1 for atom in group)

    def close() -> None:
        if not group:
            return
        text = "\n".join(atom.text for atom in group)
        start = offsets[group[0].unit] + group[0].start
        end = offsets[group[-1].unit] + group[-1].end
        notes = [
            (offsets[atom.unit] + note.offset - start, note.word, note.meaning)
            for atom in group
            for note in work.units[atom.unit].notes
            if atom.start < note.offset <= atom.end
        ]
        passages.append(Passage(text, start, end, work.units[group[0].unit].section, notes=notes))
        group.clear()

    for atom in atoms(work.units):
        if group:
            changed = work.units[group[-1].unit].section != work.units[atom.unit].section
            if changed or size() + len(atom.text) > LONGEST or size() >= ENOUGH:
                close()
        group.append(atom)
    close()

    spans = []
    for theme in work.themes:
        start = offsets[min(theme.start[0], len(work.units))] + theme.start[1]
        end = offsets[min(theme.end[0], len(work.units))] + theme.end[1]
        if 0 < end - start <= THEME_LIMIT:
            spans.append((end - start, start, end, theme.name))
    spans.sort()
    for passage in passages:
        length = max(1, passage.end - passage.start)
        for span, start, end, name in spans:
            shared = min(end, passage.end) - max(start, passage.start)
            if shared >= 0.5 * min(length, span) and shared >= 25 and name not in passage.themes:
                passage.themes.append(name)
    return [passage for passage in passages if readable(passage.text)]


def allowed(work: Work) -> bool:
    rights = work.rights.lower()
    if work.language != "pol" or not work.units:
        return False
    if rights.startswith("domena publiczna"):
        return True
    words = set(re.findall(r"[a-ząćęłńóśźż]+", rights))
    if any(mark in words if len(mark) == 2 else mark in rights for mark in CLOSED_LICENCES):
        return False
    return any(mark in rights for mark in FREE_LICENCES)


def convert(path: Path) -> dict:
    work = read_work(path.stem, path.read_bytes())
    used = allowed(work)
    return {
        "slug": work.slug,
        "title": work.title,
        "authors": work.authors,
        "translators": work.translators,
        "epoch": work.epoch,
        "kind": work.kind,
        "genre": work.genre,
        "language": work.language,
        "rights": work.rights,
        "parent": work.parent,
        "summary": work.summary,
        "headings": work.headings,
        "used": used,
        "passages": [vars(passage) for passage in split_work(work)] if used else [],
    }


def build_corpus(folder: Path, workers: int = 6) -> dict[str, int]:
    paths = sorted((folder / "books").glob("*.xml"))
    seen: set[str] = set()
    counts = {"files": len(paths), "works": 0, "passages": 0, "repeated": 0}
    with (
        ProcessPoolExecutor(workers) as pool,
        (folder / "corpus.jsonl").open("w", encoding="utf-8") as output,
    ):
        for work in pool.map(convert, paths, chunksize=40):
            unique = []
            for passage in work["passages"]:
                key = re.sub(r"\W+", "", passage["text"]).lower()
                if key in seen:
                    counts["repeated"] += 1
                    continue
                seen.add(key)
                unique.append(passage)
            work["passages"] = unique
            counts["works"] += bool(unique)
            counts["passages"] += len(unique)
            output.write(json.dumps(work, ensure_ascii=False) + "\n")
    return counts


def school_works(works: list[dict], listed: set[str]) -> set[str]:
    parents = {work["slug"]: work["parent"] for work in works}
    chosen = set()
    for slug in parents:
        at, steps = slug, 0
        while at and steps < 6:
            if at in listed:
                chosen.add(slug)
                break
            at, steps = parents.get(at, ""), steps + 1
    return chosen


def factual(work: dict) -> bool:
    genres = [genre.split() for genre in work["genre"].lower().split(",")]
    return all(FACTUAL_GENRES.intersection(genre) for genre in genres)


def library_works(works: list[dict], listed: set[str]) -> list[dict]:
    school = school_works(works, listed)
    chosen = []
    for work in works:
        if not work["passages"]:
            continue
        work["school"] = work["slug"] in school
        if work["school"] or (not work["translators"] and not factual(work)):
            chosen.append(work)
    return chosen


def load_corpus(folder: Path) -> list[dict]:
    with (folder / "corpus.jsonl").open(encoding="utf-8") as source:
        return [json.loads(line) for line in source]
