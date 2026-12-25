from dataclasses import dataclass

import numpy as np

from quilldex.store import Store

SOURCE = "https://wolnelektury.pl/katalog/lektura/"


@dataclass
class Found:
    score: float
    author: str
    title: str
    heading: str
    themes: list[str]
    text: str
    address: str


class Library:
    def __init__(self, store: Store, numbers: np.ndarray, values: np.ndarray) -> None:
        self.store = store
        self.numbers = numbers
        self.values = values
        self.work = np.asarray(store.work[numbers])

    def scores(self, query: np.ndarray, step: int = 65536) -> np.ndarray:
        parts = [
            self.values[begin : begin + step].astype(np.float32) @ query
            for begin in range(0, len(self.values), step)
        ]
        return np.concatenate(parts)

    def allowed(self, author: str = "", school: bool = False) -> np.ndarray:
        wanted = [
            (not school or work["school"]) and author.lower() in ", ".join(work["authors"]).lower()
            for work in self.store.works
        ]
        return np.array(wanted, dtype=bool)[self.work]

    def best(
        self, query: np.ndarray, count: int, allowed: np.ndarray | None = None, per_work: int = 2
    ) -> list[Found]:
        scores = self.scores(query)
        if allowed is not None:
            scores[~allowed] = -np.inf
        taken: dict[int, list[int]] = {}
        chosen = []
        for place in np.argsort(-scores, kind="stable"):
            if len(chosen) == count or scores[place] == -np.inf:
                break
            others = taken.setdefault(int(self.work[place]), [])
            number = int(self.numbers[place])
            if len(others) < per_work and all(abs(number - other) > 1 for other in others):
                others.append(number)
                chosen.append(self.found(number, float(scores[place])))
        return chosen

    def found(self, number: int, score: float) -> Found:
        work = self.store.works[self.store.work[number]]
        return Found(
            score=score,
            author=", ".join(work["authors"]),
            title=work["title"],
            heading=self.store.heading(number),
            themes=[self.store.themes[theme] for theme in self.store.themes_of(number)],
            text=self.store.text(number),
            address=f"{SOURCE}{work['slug']}/",
        )
