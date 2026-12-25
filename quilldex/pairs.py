import hashlib
import json
import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from quilldex.descriptions import summary_sentences
from quilldex.evaluation import damaged, held_out
from quilldex.passages import sentences
from quilldex.store import Store

WORD = re.compile(r"\w+")
MARKS = re.compile(r"[—–„”«»\"()\[\]…]+")
NUMBERING = re.compile(
    r"^(?:rozdział|księga|część|tom|list|pieśń|akt|scena)?\s*[\w-]*\s*[.:]\s+", re.IGNORECASE
)
GRAMMAR = re.compile(
    r"konstrukcj|form[aąyie]\b|końców|czasownik|rzeczownik|przymiotnik|zaim|przysł[oó]w|liczb|przypad|"
    r"przestaw|\b[NDCBM]\.? ?l[mp]|wyraz|pisown|wymow|akcent|rym|rytm|sylab|wers|odmian|składni|"
    r"słow[oa]\b|zapis|druk|wyd\.",
    re.IGNORECASE,
)
SHORT_MEANING = 5
NEAR, FAR = 3, 24


@dataclass
class Pair:
    kind: str
    query: str
    passage: str | int
    number: int
    themes: tuple[int, ...] = ()
    against: list[int] = field(default_factory=list)


def tuning_author(authors: list[str]) -> bool:
    return any(int(hashlib.sha1(author.encode()).hexdigest(), 16) % 8 == 1 for author in authors)


def unseen_theme(name: str) -> bool:
    return int(hashlib.sha1(name.lower().encode()).hexdigest(), 16) % 10 == 0


def without_names(text: str, random: np.random.Generator, chance: float) -> str:
    words = text.split()
    kept = [
        word
        for place, word in enumerate(words)
        if place == 0 or not word.strip("„(«—").istitle() or random.random() > chance
    ]
    return " ".join(kept)


def loosened(text: str, random: np.random.Generator, dropped: float = 0.1) -> str:
    text = MARKS.sub(" ", text)
    words = [word for word in text.split() if random.random() > dropped]
    text = " ".join(words) or text
    if random.random() < 0.7:
        text = text.rstrip(" .,;:!?")
    return text.lower() if random.random() < 0.6 else text


class Pairs:
    def __init__(self, store: Store, excluded: np.ndarray, seed: int = 1) -> None:
        self.store = store
        self.random = np.random.default_rng(seed)
        usable = np.array([not held_out(work["authors"]) for work in store.works])[store.work]
        usable[excluded] = False
        self.usable = usable
        self.first = np.searchsorted(store.work, np.arange(len(store.works) + 1))
        self.themed = np.diff(store.theme_offsets) > 0
        per_work = np.bincount(store.work, weights=self.themed, minlength=len(store.works))
        self.annotated = per_work >= 5
        english = json.loads(Path(__file__).with_name("themes_en.json").read_text(encoding="utf-8"))
        self.names = store.themes
        self.english = [english.get(name, "") for name in store.themes]
        self.allowed_themes = {number for number, name in enumerate(store.themes) if not unseen_theme(name)}
        self.theme_works = [
            (work, numbers)
            for work, numbers in self.by_work(np.flatnonzero(usable & self.themed))
            if self.annotated[work]
        ]
        self.all_works = self.by_work(np.flatnonzero(usable))
        self.notes = self.load_notes()
        self.summaries = [
            (work, text)
            for work, text in summary_sentences(store)
            if not held_out(store.works[work]["authors"]) and not tuning_author(store.works[work]["authors"])
        ]
        self.headings = list(self.load_headings())
        self.labels: dict[str, tuple[np.ndarray, np.ndarray, np.ndarray]] = {}

    def by_work(self, numbers: np.ndarray) -> list[tuple[int, np.ndarray]]:
        owners = self.store.work[numbers]
        cuts = np.flatnonzero(np.diff(owners)) + 1
        return [(int(self.store.work[part[0]]), part) for part in np.split(numbers, cuts) if len(part)]

    def load_notes(self) -> list[tuple[int, int, str, str]]:
        kept = []
        for number, place, word, meaning in self.store.notes():
            if not self.usable[number]:
                continue
            meaning = re.sub(
                r"^(?:tu|dziś|dzisiaj|daw\.|dziś popr\.|inaczej|właśc\.)\s*:?\s*", "", meaning
            ).strip(" .;")
            if len(meaning) >= 3 and not re.search(r"\d{3}", meaning) and not GRAMMAR.search(meaning):
                kept.append((number, place, re.sub(r"\s*\([^)]*\)", "", word), meaning))
        return kept

    def load_headings(self) -> Iterator[tuple[int, int, str]]:
        for number, work in enumerate(self.store.works):
            if held_out(work["authors"]):
                continue
            for section, heading in enumerate(work["headings"]):
                title = NUMBERING.sub("", heading.split(" · ")[-1])
                if len(WORD.findall(title)) >= 4:
                    yield number, section, title

    def section_numbers(self, work: int, section: int) -> np.ndarray:
        numbers = np.arange(self.first[work], self.first[work + 1])
        return numbers[self.store.section[numbers] == section]

    def pick_work(self, works: list[tuple[int, np.ndarray]], weights: np.ndarray) -> np.ndarray:
        return works[int(np.searchsorted(weights, self.random.random()))][1]

    @staticmethod
    def shares(works: list[tuple[int, np.ndarray]]) -> np.ndarray:
        sizes = np.sqrt([len(numbers) for _, numbers in works])
        return np.cumsum(sizes / sizes.sum())

    def theme_query(self, themes: list[int]) -> str:
        if self.random.random() < 0.2 and all(self.english[theme] for theme in themes):
            names = [self.english[theme].lower() for theme in themes]
            shape = self.random.choice(["{}", "a passage about {}", "{}"])
            return shape.format(" and ".join(names) if len(names) == 2 else ", ".join(names))
        names = [self.names[theme].lower() for theme in themes]
        shape = self.random.choice(["{}", "{}", "motyw: {}", "fragment, temat: {}", "cytat, motyw {}"])
        joint = " i " if len(names) == 2 and self.random.random() < 0.5 else ", "
        return shape.format(joint.join(names))

    def theme_pairs(self, count: int) -> Iterator[Pair]:
        weights = self.shares(self.theme_works)
        made = 0
        while made < count:
            numbers = self.pick_work(self.theme_works, weights)
            for number in self.random.choice(numbers, min(4, len(numbers)), replace=False):
                themes = [
                    int(theme) for theme in self.store.themes_of(number) if theme in self.allowed_themes
                ]
                if not themes or made >= count:
                    continue
                size = min(len(themes), int(self.random.choice([1, 2, 3], p=[0.45, 0.35, 0.2])))
                chosen = [int(theme) for theme in self.random.choice(themes, size, replace=False)]
                made += 1
                yield Pair("theme", self.theme_query(chosen), int(number), int(number), tuple(chosen))

    def sentence_pairs(self, count: int) -> Iterator[Pair]:
        weights = self.shares(self.all_works)
        made = 0
        while made < count:
            numbers = self.pick_work(self.all_works, weights)
            for number in self.random.choice(numbers, min(4, len(numbers)), replace=False):
                pair = self.sentence_pair(int(number))
                if pair and made < count:
                    made += 1
                    yield pair

    def sentence_pair(self, number: int) -> Pair | None:
        text = self.store.text(number)
        words = text.split()
        if self.random.random() < 0.3:
            if len(words) < 12:
                return None
            size = int(self.random.integers(5, min(20, len(words) - 2)))
            begin = int(self.random.integers(0, len(words) - size))
            return Pair("quote", damaged(" ".join(words[begin : begin + size]), self.random), number, number)
        parts = [text[a:b].strip() for a, b in sentences(text)]
        if len(parts) < 2 and "\n" in text:
            lines = text.split("\n")
            half = len(lines) // 2
            parts = ["\n".join(lines[:half]), "\n".join(lines[half:])]
        parts = [part for part in parts if part]
        choices = [place for place, part in enumerate(parts) if 4 <= len(part.split()) <= 40]
        if len(parts) < 2 or not choices:
            return None
        place = int(self.random.choice(choices))
        query = loosened(without_names(parts[place], self.random, 0.7), self.random)
        rest = " ".join(parts[:place] + parts[place + 1 :])
        if len(rest) < 60 or len(query.split()) < 3:
            return None
        return Pair("sentence", query, rest, number)

    def note_pairs(self, count: int) -> Iterator[Pair]:
        made = 0
        while made < count:
            number, place, word, meaning = self.notes[int(self.random.integers(len(self.notes)))]
            text = self.store.text(number)
            size = len(meaning.split())
            if size > SHORT_MEANING:
                query = " ".join(re.split(r"[;.]", meaning)[0].split()[:18])
                if len(query.split()) < 3:
                    continue
            else:
                begin = max(0, place - len(word))
                if text[begin:place].lower() != word.lower():
                    continue
                meaning = re.split(r"[,;]", meaning)[0]
                modern = text[:begin] + meaning + text[place:]
                spans = [(a, b) for a, b in sentences(modern) if a <= begin < b]
                if not spans or ("\n" in text and len(modern) > 200):
                    a, b = max(0, begin - 70), min(len(modern), begin + len(meaning) + 70)
                    a = modern.find(" ", a) + 1 if a else 0
                    spans = [(a, modern.rfind(" ", 0, b) if b < len(modern) else b)]
                query = modern[spans[0][0] : spans[0][1]]
                if len(query.split()) > 30:
                    continue
                query = loosened(without_names(query, self.random, 0.5), self.random, 0.15)
            made += 1
            yield Pair("note", query, number, number)

    def label(self, kind: str, queries: np.ndarray, vectors: Callable[[np.ndarray], np.ndarray]) -> None:
        items = self.summaries if kind == "summary" else self.headings
        near = np.full((len(items), NEAR), -1, dtype=np.int64)
        scores = np.zeros((len(items), NEAR), dtype=np.float32)
        far = np.full((len(items), FAR), -1, dtype=np.int64)
        owner, table = -1, np.empty(0)
        for place, (item, query) in enumerate(zip(items, queries, strict=True)):
            if item[0] != owner:
                owner = item[0]
                table = vectors(np.arange(self.first[owner], self.first[owner + 1]))
            if kind == "summary":
                numbers = np.arange(self.first[owner], self.first[owner + 1])
            else:
                numbers = self.section_numbers(owner, item[1])
            numbers = numbers[self.usable[numbers]]
            likeness = table[numbers - self.first[owner]] @ query
            if not likeness.any():
                continue
            order = np.argsort(-likeness)
            top = order[:NEAR]
            near[place, : len(top)] = numbers[top]
            scores[place, : len(top)] = likeness[top]
            rest = numbers[order[max(20, len(order) // 2) :]]
            if len(rest):
                far[place] = self.random.choice(rest, FAR)
        self.labels[kind] = (near, scores, far)

    def save_labels(self, path: Path) -> None:
        np.savez(
            path,
            **{
                f"{kind}_{part}": value
                for kind in self.labels
                for part, value in enumerate(self.labels[kind])
            },
        )

    def load_labels(self, path: Path) -> None:
        with np.load(path) as saved:
            self.labels = {
                kind: tuple(saved[f"{kind}_{part}"] for part in range(3)) for kind in ("summary", "heading")
            }

    def labelled_pairs(self, kind: str, count: int) -> Iterator[Pair]:
        items = self.summaries if kind == "summary" else self.headings
        near, scores, far = self.labels[kind]
        made = 0
        while made < count:
            place = int(self.random.integers(len(items)))
            size = int((near[place] >= 0).sum())
            if size == 0:
                continue
            chances = np.exp((scores[place, :size] - scores[place, 0]) / 0.02)
            number = int(self.random.choice(near[place, :size], p=chances / chances.sum()))
            against = []
            if far[place, 0] >= 0 and self.random.random() < 0.6:
                against = [int(self.random.choice(far[place]))]
            text = without_names(items[place][-1], self.random, 0.6 if kind == "summary" else 0.3)
            made += 1
            yield Pair(kind, loosened(text, self.random), number, number, against=against)

    def batch(self, plan: dict[str, int]) -> list[Pair]:
        return [
            *self.theme_pairs(plan["theme"]),
            *self.sentence_pairs(plan["sentence"]),
            *self.note_pairs(plan["note"]),
            *self.labelled_pairs("summary", plan["summary"]),
            *self.labelled_pairs("heading", plan["heading"]),
        ]
