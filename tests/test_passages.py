import pytest

from quilldex.markup import read_work
from quilldex.passages import (
    LONGEST,
    SHORTEST,
    allowed,
    factual,
    library_works,
    prose_ranges,
    school_works,
    sentences,
    split_work,
    verse_ranges,
)

SENTENCE = "Wieczorem długo siedzieli przy stole i rozmawiali o dawnych czasach. "


def test_sentences_ignore_abbreviations():
    text = "Przyszedł p. Wokulski. Usiadł. Milczał."
    assert [text[a:b].strip() for a, b in sentences(text)] == [
        "Przyszedł p. Wokulski.",
        "Usiadł.",
        "Milczał.",
    ]


def test_long_prose_is_cut_at_sentences_without_losing_text():
    text = (SENTENCE * 20).strip()
    ranges = prose_ranges(text)
    assert "".join(text[a:b] for a, b in ranges) == text
    assert all(b - a <= LONGEST for a, b in ranges)
    assert all(text[a:b].rstrip().endswith(".") for a, b in ranges)


def test_a_sentence_without_an_end_is_still_cut():
    text = "bardzo długie zdanie, " * 60
    assert all(b - a <= LONGEST + 2 * SHORTEST for a, b in prose_ranges(text))


def test_verse_is_cut_between_lines():
    lines = [f"To jest wers numer {name}," for name in "abcdefghijklmnopqrstuvw"]
    text = "\n".join(lines)
    parts = [text[a:b].split("\n") for a, b in verse_ranges(text)]
    assert [line for part in parts for line in part] == lines
    assert max(map(len, parts)) <= 12


def test_passages_do_not_cross_headings_and_carry_motifs(book):
    content = (
        '<powiesc><naglowek_rozdzial>I</naglowek_rozdzial><akap><begin id="b1"/><motyw id="m1">Dom</motyw>'
        f'{SENTENCE}<end id="e1"/></akap><naglowek_rozdzial>II</naglowek_rozdzial>'
        f"<akap>{SENTENCE}</akap></powiesc>"
    )
    first, second = split_work(read_work("dom", book(content)))
    assert (first.section, second.section) == (1, 2)
    assert (first.themes, second.themes) == (["Dom"], [])


def test_drama_passages_name_the_speaker(book):
    content = (
        "<dramat_wspolczesny><naglowek_osoba>ANNA</naglowek_osoba>"
        f"<kwestia><akap>{SENTENCE}</akap></kwestia></dramat_wspolczesny>"
    )
    assert split_work(read_work("dom", book(content)))[0].text.startswith("Anna: Wieczorem")


def test_note_positions_point_into_the_passage(book):
    text = f"{SENTENCE}Miał kaftan<pe>kaftan --- okrycie</pe> i czapkę na głowie."
    content = f"<powiesc><akap>{text}</akap></powiesc>"
    passage = split_work(read_work("dom", book(content)))[0]
    place, word, _ = passage.notes[0]
    assert passage.text[:place].endswith(word)


@pytest.mark.parametrize(
    ("rights", "used"),
    [
        ("Domena publiczna - autor zmarł w 1912", True),
        ("Licencja Wolnej Sztuki 1.3", True),
        ("Creative Commons Uznanie autorstwa - Na tych samych warunkach 3.0", True),
        ("Creative Commons Uznanie autorstwa - Użycie niekomercyjne 3.0", False),
        ("CC BY-NC-ND 4.0", False),
        ("Wszystkie prawa zastrzeżone", False),
    ],
)
def test_only_free_texts_are_used(book, rights, used):
    assert allowed(read_work("dom", book(f"<powiesc><akap>{SENTENCE}</akap></powiesc>", rights))) is used


def test_other_languages_are_left_out(book):
    assert not allowed(read_work("dom", book(f"<powiesc><akap>{SENTENCE}</akap></powiesc>", language="ger")))


def test_library_keeps_school_books_and_leaves_out_translations_and_letters():
    def row(slug, genre="Powieść", translators=(), parent=""):
        return {
            "slug": slug,
            "genre": genre,
            "translators": list(translators),
            "parent": parent,
            "passages": [1],
        }

    works = [
        row("polska"),
        row("obca", translators=["X"]),
        row("listy", genre="List"),
        row("tom", genre="List", translators=["X"], parent="cykl"),
        row("cykl"),
    ]
    assert school_works(works, {"cykl"}) == {"cykl", "tom"}
    assert [work["slug"] for work in library_works(works, {"cykl"})] == ["polska", "tom", "cykl"]
    assert factual({"genre": "Reportaż podróżniczy"})
    assert not factual({"genre": "Powieść, List"})
    assert not factual({"genre": "Epos rycerski"})
