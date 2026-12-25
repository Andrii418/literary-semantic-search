import json
from collections.abc import Iterator
from pathlib import Path

import numpy as np

from quilldex.passages import library_works, school_works


class Store:
    def __init__(self, folder: Path) -> None:
        self.folder = folder
        self.works: list[dict] = json.loads((folder / "works.json").read_text(encoding="utf-8"))
        self.themes: list[str] = json.loads((folder / "themes.json").read_text(encoding="utf-8"))
        self.data = np.memmap(folder / "texts.bin", dtype=np.uint8, mode="r")
        self.offsets = np.load(folder / "offsets.npy", mmap_mode="r")
        self.work = np.load(folder / "work.npy", mmap_mode="r")
        self.start = np.load(folder / "start.npy", mmap_mode="r")
        self.section = np.load(folder / "section.npy", mmap_mode="r")
        self.library = np.load(folder / "library.npy", mmap_mode="r")
        self.theme_offsets = np.load(folder / "theme_offsets.npy", mmap_mode="r")
        self.theme_values = np.load(folder / "theme_values.npy", mmap_mode="r")

    def __len__(self) -> int:
        return len(self.work)

    def text(self, number: int) -> str:
        return self.data[self.offsets[number] : self.offsets[number + 1]].tobytes().decode("utf-8")

    def texts(self, numbers: Iterator[int]) -> Iterator[str]:
        for number in numbers:
            yield self.text(number)

    def themes_of(self, number: int) -> np.ndarray:
        return self.theme_values[self.theme_offsets[number] : self.theme_offsets[number + 1]]

    def heading(self, number: int) -> str:
        return self.works[self.work[number]]["headings"][self.section[number]]

    def notes(self) -> Iterator[tuple[int, int, str, str]]:
        with (self.folder / "notes.jsonl").open(encoding="utf-8") as source:
            for line in source:
                yield tuple(json.loads(line))


def read_lines(path: Path) -> Iterator[dict]:
    with path.open(encoding="utf-8") as source:
        for line in source:
            yield json.loads(line)


def build_store(data: Path) -> dict[str, int]:
    folder = data / "store"
    folder.mkdir(exist_ok=True)
    listed = set(json.loads((data / "school.json").read_text(encoding="utf-8")))
    outline = []
    for work in read_lines(data / "corpus.jsonl"):
        work["passages"] = len(work["passages"])
        outline.append(work)
    school = school_works(outline, listed)
    chosen = {work["slug"] for work in library_works(outline, listed)}
    works, theme_numbers = [], {}
    offsets, owners, starts, sections, library = [0], [], [], [], []
    theme_offsets, theme_values = [0], []
    with (
        (folder / "texts.bin").open("wb") as texts,
        (folder / "notes.jsonl").open("w", encoding="utf-8") as notes,
    ):
        for work in read_lines(data / "corpus.jsonl"):
            passages = work.pop("passages")
            if not passages:
                continue
            work["school"] = work["slug"] in school
            work["library"] = work["slug"] in chosen
            for passage in passages:
                content = passage["text"].encode("utf-8")
                texts.write(content)
                for place, word, meaning in passage["notes"]:
                    notes.write(json.dumps([len(owners), place, word, meaning], ensure_ascii=False) + "\n")
                offsets.append(offsets[-1] + len(content))
                owners.append(len(works))
                starts.append(passage["start"])
                sections.append(passage["section"])
                library.append(work["library"])
                for theme in passage["themes"]:
                    theme_values.append(theme_numbers.setdefault(theme, len(theme_numbers)))
                theme_offsets.append(len(theme_values))
            works.append(work)
    np.save(folder / "offsets.npy", np.array(offsets, dtype=np.int64))
    np.save(folder / "work.npy", np.array(owners, dtype=np.int32))
    np.save(folder / "start.npy", np.array(starts, dtype=np.int32))
    np.save(folder / "section.npy", np.array(sections, dtype=np.int32))
    np.save(folder / "library.npy", np.array(library, dtype=bool))
    np.save(folder / "theme_offsets.npy", np.array(theme_offsets, dtype=np.int64))
    np.save(folder / "theme_values.npy", np.array(theme_values, dtype=np.int32))
    (folder / "works.json").write_text(json.dumps(works, ensure_ascii=False), encoding="utf-8")
    (folder / "themes.json").write_text(json.dumps(list(theme_numbers), ensure_ascii=False), encoding="utf-8")
    return {
        "works": len(works),
        "passages": len(owners),
        "library": sum(library),
        "themes": len(theme_numbers),
    }
