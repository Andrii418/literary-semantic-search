import re
from array import array
from collections import Counter
from collections.abc import Callable, Sequence

import numpy as np

WORD = re.compile(r"\w+")
STEM = 6


def words(text: str) -> list[str]:
    return WORD.findall(text.lower())


class KeywordIndex:
    def __init__(self, texts: Sequence[str], queries: list[str], stem: Callable[[str], str]) -> None:
        self.stem = stem
        wanted = {stem(word) for query in queries for word in words(query)}
        self.postings = {term: (array("i"), array("i")) for term in wanted}
        lengths = array("i")
        for number, text in enumerate(texts):
            found = words(text)
            lengths.append(len(found))
            for term, count in Counter(stem(word) for word in found).items():
                if term in wanted:
                    places, counts = self.postings[term]
                    places.append(number)
                    counts.append(count)
        self.lengths = np.array(lengths, dtype=np.float32)

    def scores(self, query: str, k: float = 1.2, b: float = 0.75) -> np.ndarray:
        total = np.zeros(len(self.lengths), dtype=np.float32)
        norm = k * (1 - b + b * self.lengths / self.lengths.mean())
        for term in {self.stem(word) for word in words(query)}:
            places, counts = (np.array(values, dtype=np.int64) for values in self.postings[term])
            if len(places) == 0:
                continue
            rarity = np.log(1 + (len(self.lengths) - len(places) + 0.5) / (len(places) + 0.5))
            total[places] += rarity * counts * (k + 1) / (counts + norm[places])
        return total
