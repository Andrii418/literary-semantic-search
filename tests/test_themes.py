import numpy as np

from quilldex.themes import marked_themes, recognised, shown_themes, theme_vectors


def test_motifs_that_differ_only_in_case_are_joined(store):
    store.themes[store.themes.index("Śmiech")] = "rzeka"
    names, table = shown_themes(store, np.flatnonzero(store.library))
    assert len(names) == 2
    assert table[0] == table[2]


def test_every_passage_keeps_its_motifs(store):
    numbers = np.flatnonzero(store.library)
    names, table = shown_themes(store, numbers)
    marked = marked_themes(store, numbers, table)
    for number, found in zip(numbers, marked, strict=True):
        assert {names[theme] for theme in found} == {store.themes[theme] for theme in store.themes_of(number)}


def test_motifs_are_recognised_by_their_passages():
    values = np.eye(4, dtype=np.float16)[[0, 0, 1, 1, 2, 3]]
    nothing = np.array([], dtype=int)
    marked = [np.array([0]), np.array([0]), np.array([1]), np.array([1]), nothing, nothing]
    vectors = theme_vectors(values, marked, np.zeros((3, 4), dtype=np.float32))
    assert np.allclose(vectors[2], 0)
    queries = np.eye(4, dtype=np.float32)[[0, 1, 3]]
    wanted = [np.array([0]), np.array([1]), np.array([0])]
    assert recognised(vectors, queries, wanted, 1).tolist() == [True, True, False]
