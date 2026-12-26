import numpy as np

from quilldex.store import Store


def shown_themes(store: Store, numbers: np.ndarray) -> tuple[list[str], np.ndarray]:
    usage = np.zeros(len(store.themes), dtype=np.int64)
    for number in numbers:
        usage[store.themes_of(int(number))] += 1
    chosen: dict[str, int] = {}
    for theme in np.argsort(-usage, kind="stable"):
        if usage[theme]:
            chosen.setdefault(store.themes[theme].lower(), int(theme))
    kept = sorted(chosen.values())
    places = {theme: place for place, theme in enumerate(kept)}
    table = [places.get(chosen.get(name.lower(), -1), -1) for name in store.themes]
    return [store.themes[theme] for theme in kept], np.array(table)


def marked_themes(store: Store, numbers: np.ndarray, table: np.ndarray) -> list[np.ndarray]:
    return [np.unique(table[store.themes_of(int(number))]) for number in numbers]


def unit(rows: np.ndarray) -> np.ndarray:
    return rows / np.maximum(np.linalg.norm(rows, axis=1, keepdims=True), 1e-12)


def theme_vectors(values: np.ndarray, marked: list[np.ndarray], named: np.ndarray) -> np.ndarray:
    rows = np.repeat(np.arange(len(marked)), [len(found) for found in marked])
    themes = np.concatenate(marked).astype(np.int64)
    total = np.zeros((len(named), values.shape[1]), dtype=np.float32)
    np.add.at(total, themes, np.asarray(values[rows], dtype=np.float32))
    average = np.asarray(values[::5], dtype=np.float32).mean(0)
    centres = unit(unit(total) - average)
    centres[np.bincount(themes, minlength=len(named)) == 0] = 0
    return centres + named


def recognised(vectors: np.ndarray, queries: np.ndarray, marked: list[np.ndarray], count: int) -> np.ndarray:
    best = np.argsort(-(queries @ vectors.T), axis=1)[:, :count]
    return np.array([np.isin(row, found).any() for row, found in zip(best, marked, strict=True)])
