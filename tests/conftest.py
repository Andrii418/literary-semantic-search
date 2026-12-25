import json

import pytest

from quilldex.store import Store, build_store

HEAD = """<utwor>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/" rdf:about="x">
<dc:creator xml:lang="pl">Kowalska, Maria</dc:creator>
<dc:title xml:lang="pl">Dom nad rzeką</dc:title>
<dc:relation.isPartOf>https://wolnelektury.pl/katalog/lektura/cykl/</dc:relation.isPartOf>
<dc:subject.period xml:lang="pl">Pozytywizm</dc:subject.period>
<dc:subject.type xml:lang="pl">Epika</dc:subject.type>
<dc:subject.genre xml:lang="pl">Powieść</dc:subject.genre>
<dc:rights xml:lang="pl">Domena publiczna - autorka zmarła w 1910</dc:rights>
<dc:language xml:lang="pl">pol</dc:language>
</rdf:Description>
</rdf:RDF>
"""


@pytest.fixture
def book():
    def make(content: str, rights: str = "", language: str = "") -> bytes:
        text = HEAD + content + "\n</utwor>"
        if rights:
            text = text.replace("Domena publiczna - autorka zmarła w 1910", rights)
        if language:
            text = text.replace(">pol<", f">{language}<")
        return text.encode("utf-8")

    return make


def passage(text: str, start: int, section: int = 0, themes=(), notes=()) -> dict:
    return {
        "text": text,
        "start": start,
        "end": start + len(text),
        "section": section,
        "themes": list(themes),
        "notes": list(notes),
    }


def work(slug: str, author: str, passages: list[dict], **changes) -> dict:
    return {
        "slug": slug,
        "title": slug.title(),
        "authors": [author],
        "translators": [],
        "epoch": "Pozytywizm",
        "kind": "Epika",
        "genre": "Powieść",
        "language": "pol",
        "rights": "Domena publiczna",
        "parent": "",
        "summary": "",
        "headings": [""],
        "used": True,
        "passages": passages,
        **changes,
    }


@pytest.fixture
def store(tmp_path) -> Store:
    works = [
        work(
            "rzeka",
            "Maria Kowalska",
            [
                passage("Stał nad brzegiem i długo patrzył na ciemną wodę.", 0, 0, ["Rzeka", "Samotność"]),
                passage("Nikt go nie wołał, więc wrócił dopiero nocą.", 60, 1, ["Samotność"]),
            ],
            headings=["", "Rozdział pierwszy · Powrót do domu"],
        ),
        work("pusty", "Jan Nowak", []),
        work(
            "listy",
            "Jan Nowak",
            [passage("Droga siostro, piszę do Ciebie z dalekiego miasta.", 0)],
            genre="List",
        ),
        work(
            "lektura",
            "Adam Zieliński",
            [passage("Śmiał się głośno, choć w oczach miał łzy.", 0, 0, ["Śmiech"])],
            translators=["Ktoś Inny"],
        ),
    ]
    (tmp_path / "school.json").write_text(json.dumps(["lektura"]), encoding="utf-8")
    with (tmp_path / "corpus.jsonl").open("w", encoding="utf-8") as target:
        for row in works:
            target.write(json.dumps(row, ensure_ascii=False) + "\n")
    build_store(tmp_path)
    return Store(tmp_path / "store")
