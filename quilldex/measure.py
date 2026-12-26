from pathlib import Path

import numpy as np
import torch

from quilldex.descriptions import summary_sentences
from quilldex.encoder import PASSAGE, QUERY, Encoder
from quilldex.evaluation import (
    annotated_passages,
    described_passages,
    held_out,
    held_out_passages,
    quoted_passages,
    ranking_scores,
    theme_scores,
    theme_table,
)
from quilldex.pairs import tuning_author, without_names
from quilldex.store import Store
from quilldex.themes import marked_themes, recognised, shown_themes, theme_vectors
from quilldex.tokens import Tokens


class Vectors:
    def __init__(self, numbers: np.ndarray, values: np.ndarray, total: int, device: str = "cuda") -> None:
        self.numbers = numbers
        self.place = np.full(total, -1, dtype=np.int64)
        self.place[numbers] = np.arange(len(numbers))
        self.values = torch.empty(values.shape, dtype=torch.float16, device=device)
        for begin in range(0, len(values), 65536):
            block = torch.from_numpy(np.array(values[begin : begin + 65536], dtype=np.float16))
            self.values[begin : begin + len(block)] = block.to(device)

    def scores(self, queries: np.ndarray) -> torch.Tensor:
        return self.values @ torch.from_numpy(queries).to(self.values).T

    def ranks(self, queries: np.ndarray, sources: np.ndarray) -> np.ndarray:
        places = torch.from_numpy(self.place[sources]).to(self.values.device)
        ranks = []
        for begin in range(0, len(queries), 64):
            scores = self.scores(queries[begin : begin + 64])
            own = scores[places[begin : begin + 64], torch.arange(scores.shape[1], device=scores.device)]
            ranks.append((scores > own).sum(0).cpu().numpy())
        return np.concatenate(ranks)

    def best(self, queries: np.ndarray, count: int, among: np.ndarray | None = None) -> np.ndarray:
        allowed = None
        if among is not None:
            allowed = torch.zeros(len(self.numbers), dtype=torch.bool, device=self.values.device)
            allowed[torch.from_numpy(self.place[among]).to(self.values.device)] = True
        found = []
        for begin in range(0, len(queries), 64):
            scores = self.scores(queries[begin : begin + 64])
            if allowed is not None:
                scores[~allowed] = -2
            found.append(self.numbers[scores.topk(count, dim=0).indices.T.cpu().numpy()])
        return np.concatenate(found)


def measure(store: Store, encoder: Encoder, vectors: Vectors, descriptions: Path, quotes: int = 300) -> dict:
    rows, gold = described_passages(store, descriptions)
    ranks = vectors.ranks(encoder.encode([row["query"] for row in rows], QUERY), gold)
    language = np.array([row["language"] for row in rows])
    result = {
        f"descriptions_{name}": ranking_scores(ranks[language == name]) for name in sorted(set(language))
    }
    texts, sources = quoted_passages(store, vectors.numbers, quotes, 7)
    result["quotes"] = ranking_scores(vectors.ranks(encoder.encode(texts, QUERY), sources))
    test = vectors.numbers[held_out_passages(store)[vectors.numbers]]
    test = annotated_passages(store, test)
    themes = theme_table(store, test, 10)
    names = [store.themes[theme].lower() for theme in themes]
    order = vectors.best(encoder.encode(names, QUERY), 10, test)
    result["themes"] = theme_scores(order, [test[places] for places in themes.values()])
    return result


def recognition(
    store: Store, encoder: Encoder, numbers: np.ndarray, values: np.ndarray, count: int = 3000
) -> dict[str, float]:
    names, table = shown_themes(store, numbers)
    marked = marked_themes(store, numbers, table)
    foreign = held_out_passages(store)[numbers]
    known = [found[:0] if other else found for found, other in zip(marked, foreign, strict=True)]
    vectors = theme_vectors(values, known, encoder.encode(names, QUERY))
    test = np.flatnonzero(foreign & (np.array([len(found) for found in marked]) > 0))
    test = np.random.default_rng(1).permutation(test)[:count]
    queries = encoder.encode([store.text(int(numbers[place])) for place in test], QUERY)
    wanted = [marked[place] for place in test]
    return {f"first_{size}": float(recognised(vectors, queries, wanted, size).mean()) for size in (1, 3, 5)}


class TuningSet:
    def __init__(
        self, store: Store, tokens: Tokens, descriptions: Path, others: int = 45000, seed: int = 11
    ) -> None:
        random = np.random.default_rng(seed)
        self.store, self.tokens = store, tokens
        rows, self.gold = described_passages(store, descriptions)
        self.queries = [row["query"] for row in rows]
        first = np.searchsorted(store.work, np.arange(len(store.works) + 1))
        told = [
            (work, text)
            for work, text in summary_sentences(store)
            if tuning_author(store.works[work]["authors"])
            and not held_out(store.works[work]["authors"])
            and first[work + 1] - first[work] <= 1200
        ]
        told = [told[place] for place in random.permutation(len(told))[:400]]
        self.events = [without_names(text, random, 1.0) for _, text in told]
        self.books = np.array([work for work, _ in told])
        books = np.concatenate([np.arange(first[work], first[work + 1]) for work in set(self.books.tolist())])
        spare = random.choice(np.flatnonzero(store.library), others, replace=False)
        self.numbers = np.unique(np.concatenate([self.gold, books, spare]))
        self.quotes, self.sources = quoted_passages(store, np.setdiff1d(self.numbers, books), 300, 5)

    def scores(self, encoder: Encoder) -> dict[str, float]:
        values = np.empty((len(self.numbers), encoder.size), dtype=np.float16)
        encoder.encode_rows(
            len(self.numbers),
            lambda begin, end: [
                encoder.row(self.tokens[number], PASSAGE) for number in self.numbers[begin:end]
            ],
            values,
            16000,
        )
        vectors = Vectors(self.numbers, values, len(self.store))
        ranks = vectors.ranks(encoder.encode(self.queries, QUERY), self.gold)
        quotes = vectors.ranks(encoder.encode(self.quotes, QUERY), self.sources)
        owners = self.store.work[vectors.best(encoder.encode(self.events, QUERY), 10)]
        return {
            "description_10": float((ranks < 10).mean()),
            "description_50": float((ranks < 50).mean()),
            "description_200": float((ranks < 200).mean()),
            "description_log": float(np.log10(ranks + 1).mean()),
            "event_book_10": float((owners == self.books[:, None]).any(1).mean()),
            "quote_10": float((quotes < 10).mean()),
        }
