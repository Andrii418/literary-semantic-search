import numpy as np
import pytest

from quilldex.search import Library


@pytest.fixture
def library(store) -> Library:
    values = np.array([[1, 0], [0.9, 0.1], [0, 1]], dtype=np.float16)
    return Library(store, np.flatnonzero(store.library), values)


def test_the_closest_passage_comes_first_with_its_source(library):
    first, second = library.best(np.array([1, 0], dtype=np.float32), 5)
    assert first.text.startswith("Stał nad brzegiem")
    assert (first.author, first.title) == ("Maria Kowalska", "Rzeka")
    assert first.themes == ["Rzeka", "Samotność"]
    assert first.address == "https://wolnelektury.pl/katalog/lektura/rzeka/"
    assert second.title == "Lektura"


def test_neighbouring_passages_are_not_repeated(library):
    texts = [found.text for found in library.best(np.array([1, 0], dtype=np.float32), 5)]
    assert not any(text.startswith("Nikt go nie wołał") for text in texts)


def test_results_can_be_narrowed(library):
    query = np.array([1, 0], dtype=np.float32)
    assert [found.title for found in library.best(query, 5, library.allowed(school=True))] == ["Lektura"]
    assert [found.title for found in library.best(query, 5, library.allowed(author="kowalska"))] == ["Rzeka"]
    assert library.best(query, 5, library.allowed(author="nikt taki")) == []
