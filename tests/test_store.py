import numpy as np
import pytest

from quilldex.evaluation import (
    annotated_passages,
    damaged,
    described_passages,
    held_out,
    ranking_scores,
    theme_scores,
    theme_table,
)
from quilldex.keywords import KeywordIndex
from quilldex.pairs import loosened, tuning_author, without_names


def test_store_returns_texts_motifs_and_headings(store):
    assert len(store) == 4
    assert store.text(0).startswith("Stał nad brzegiem")
    assert [store.themes[number] for number in store.themes_of(0)] == ["Rzeka", "Samotność"]
    assert store.heading(1) == "Rozdział pierwszy · Powrót do domu"
    assert [work["slug"] for work in store.works] == ["rzeka", "listy", "lektura"]


def test_library_skips_letters_but_keeps_school_translations(store):
    assert store.library.tolist() == [True, True, False, True]


def test_described_passages_are_found_by_book_and_place(store, tmp_path):
    path = tmp_path / "rows.json"
    path.write_text(
        '[{"book": "rzeka", "start": 60, "opening": "Nikt go", "query": "samotny powrót"}]', encoding="utf-8"
    )
    _, numbers = described_passages(store, path)
    assert numbers.tolist() == [1]


def test_motif_tables_count_only_common_motifs(store):
    numbers = np.arange(len(store))
    table = theme_table(store, numbers, 2)
    assert {store.themes[theme]: places.tolist() for theme, places in table.items()} == {"Samotność": [0, 1]}
    assert annotated_passages(store, numbers, 2).tolist() == [0, 1]


def test_scores():
    scores = ranking_scores(np.array([0, 4, 20, 90]))
    assert scores == {"recall_1": 0.25, "recall_10": 0.5, "recall_50": 0.75, "mrr_10": 0.3}
    perfect = theme_scores(np.arange(10)[None], [np.arange(10)])
    assert perfect == pytest.approx({"precision_10": 1.0, "ndcg_10": 1.0})


def test_authors_for_tests_and_for_tuning_never_overlap():
    names = [f"Autor {number}" for number in range(2000)]
    test, tuning = {n for n in names if held_out([n])}, {n for n in names if tuning_author([n])}
    assert not test & tuning
    assert 200 < len(test) < 300
    assert 200 < len(tuning) < 300


def test_text_changes_keep_the_meaning_readable():
    random = np.random.default_rng(3)
    assert without_names("Potem Wokulski milczał", random, 1.0) == "Potem milczał"
    assert loosened("— Dokąd idziesz?", random, 0.0).strip(" ?").lower() == "dokąd idziesz"
    sentence = "Wieczorem długo siedzieli przy stole i rozmawiali"
    assert len(damaged(sentence, random).split()) == len(sentence.split()) - 1


def test_keyword_index_prefers_rare_words():
    texts = ["dom i las", "dom i rzeka", "dom i dom"]
    index = KeywordIndex(texts, ["dom rzeka"], str)
    assert int(np.argmax(index.scores("dom rzeka"))) == 1
