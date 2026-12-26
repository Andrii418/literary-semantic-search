import hashlib
import json
import re
from collections.abc import Iterable
from pathlib import Path

import numpy as np

from quilldex.store import Store

SENTENCE = re.compile(r"(?<=[.!?…])\s+(?=[„«—–A-ZĄĆĘŁŃÓŚŹŻ])")


def held_out(authors: Iterable[str]) -> bool:
    return any(int(hashlib.sha1(author.encode()).hexdigest(), 16) % 8 == 0 for author in authors)


def held_out_passages(store: Store) -> np.ndarray:
    return np.array([held_out(work["authors"]) for work in store.works])[store.work]


def described_passages(store: Store, path: Path) -> tuple[list[dict], np.ndarray]:
    rows = json.loads(path.read_text(encoding="utf-8"))
    works = {work["slug"]: number for number, work in enumerate(store.works)}
    first = np.searchsorted(store.work, np.arange(len(store.works)))
    numbers = []
    for row in rows:
        begin = first[works[row["book"]]]
        end = np.searchsorted(store.work, store.work[begin], side="right")
        found = np.flatnonzero(store.start[begin:end] == row["start"])
        match = [number for number in found if store.text(begin + number).startswith(row["opening"])]
        numbers.append(begin + match[0])
    return rows, np.array(numbers)


def sentences(text: str) -> list[str]:
    return (
        [part for line in text.split("\n") for part in SENTENCE.split(line)] if "\n" not in text else [text]
    )


def damaged(sentence: str, random: np.random.Generator) -> str:
    words = sentence.split()
    del words[int(random.integers(1, len(words) - 1))]
    place = int(random.integers(1, len(words) - 1))
    word = words[place]
    if len(word) > 4:
        letter = int(random.integers(1, len(word) - 2))
        words[place] = word[:letter] + word[letter + 1] + word[letter] + word[letter + 2 :]
    return " ".join(words)


def quoted_passages(store: Store, numbers: np.ndarray, count: int, seed: int) -> tuple[list[str], np.ndarray]:
    random = np.random.default_rng(seed)
    queries, sources = [], []
    for number in random.permutation(numbers):
        words = store.text(int(number)).split()
        if len(words) < 14:
            continue
        size = int(random.integers(7, min(20, len(words) - 2)))
        begin = int(random.integers(0, len(words) - size))
        queries.append(damaged(" ".join(words[begin : begin + size]), random))
        sources.append(number)
        if len(queries) == count:
            break
    return queries, np.array(sources)


def quote_rows(store: Store, count: int, seed: int) -> list[dict]:
    rows = []
    for inside in (True, False):
        queries, sources = quoted_passages(store, np.flatnonzero(store.library == inside), count, seed)
        for query, number in zip(queries, sources, strict=True):
            work = store.works[store.work[number]]
            opening = store.text(int(number))[:80]
            rows.append(
                {
                    "quote": query,
                    "book": work["slug"] if inside else None,
                    "opening": opening if inside else None,
                }
            )
    return rows


def theme_table(store: Store, numbers: np.ndarray, least: int) -> dict[int, np.ndarray]:
    table: dict[int, list[int]] = {}
    for place, number in enumerate(numbers):
        for theme in store.themes_of(int(number)):
            table.setdefault(int(theme), []).append(place)
    return {theme: np.array(places) for theme, places in table.items() if len(places) >= least}


def annotated_passages(store: Store, numbers: np.ndarray, least: int = 5) -> np.ndarray:
    counts = np.diff(store.theme_offsets)[numbers] > 0
    owners = store.work[numbers]
    per_work = np.bincount(owners, weights=counts, minlength=len(store.works))
    return numbers[per_work[owners] >= least]


def ranking_scores(ranks: np.ndarray) -> dict[str, float]:
    return {
        "recall_1": float(np.mean(ranks < 1)),
        "recall_10": float(np.mean(ranks < 10)),
        "recall_50": float(np.mean(ranks < 50)),
        "mrr_10": float(np.mean(np.where(ranks < 10, 1 / (ranks + 1), 0))),
    }


def theme_scores(order: np.ndarray, relevant: list[np.ndarray]) -> dict[str, float]:
    gains = np.array(
        [np.isin(row[:10], places) for row, places in zip(order, relevant, strict=True)], dtype=float
    )
    discount = 1 / np.log2(np.arange(2, 12))
    ideal = np.array([discount[: min(10, len(places))].sum() for places in relevant])
    return {"precision_10": float(gains.mean()), "ndcg_10": float((gains @ discount / ideal).mean())}
