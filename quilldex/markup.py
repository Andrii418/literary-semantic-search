import re
from dataclasses import dataclass, field

from lxml import etree

NOTES = {"pe", "pa", "pr", "pt"}
SKIPPED = {
    "RDF",
    "uwaga",
    "extra",
    "abstrakt",
    "lista_osob",
    "ilustr",
    "tabela",
    "tabelka",
    "autor_utworu",
    "nazwa_utworu",
    "dzielo_nadrzedne",
    "podtytul",
    "zastepnik_akapitu",
    "zastepnik_wersu",
    "nota_red",
    "blok",
    "video",
}
HEADINGS = {
    "naglowek_czesc": 0,
    "naglowek_akt": 0,
    "naglowek_rozdzial": 1,
    "naglowek_scena": 1,
    "srodtytul": 2,
    "naglowek_podrozdzial": 3,
}
PROSE = {"akap", "akap_dialog", "akap_cd", "miejsce_czas", "punkt", "wers_do_prawej"}
VERSE = {"strofa"}
SPACES = re.compile(r"[ \t\r\n\u00a0]+")
LINE_ENDS = re.compile(r"[ \t]*/[ \t]*\r?\n\s*")
DC = "{http://purl.org/dc/elements/1.1/}"


@dataclass
class Note:
    offset: int
    word: str
    meaning: str


@dataclass
class Unit:
    text: str
    verse: bool
    speaker: str
    section: int
    notes: list[Note] = field(default_factory=list)


@dataclass
class Theme:
    name: str
    start: tuple[int, int]
    end: tuple[int, int]


@dataclass
class Work:
    slug: str
    title: str
    authors: list[str]
    translators: list[str]
    epoch: str
    kind: str
    genre: str
    language: str
    rights: str
    parent: str
    summary: str
    headings: list[str]
    units: list[Unit]
    themes: list[Theme]


def typography(text: str) -> str:
    text = text.replace("---", "—").replace("--", "–").replace(",,", "„").replace('"', "”")
    return text.replace("<<", "«").replace(">>", "»").replace("\u00ad", "").replace("\ufeff", "")


def name_of(element: etree._Element) -> str:
    return etree.QName(element).localname if isinstance(element.tag, str) else ""


def flat_text(element: etree._Element) -> str:
    return SPACES.sub(" ", typography("".join(element.itertext()))).strip()


def visible_text(element: etree._Element) -> str:
    pieces = [element.text or ""]
    for child in element:
        if name_of(child) not in NOTES | SKIPPED | {"motyw", ""}:
            pieces.append(visible_text(child))
        pieces.append(child.tail or "")
    return SPACES.sub(" ", typography("".join(pieces))).strip()


def natural_name(name: str) -> str:
    parts = [part.strip() for part in name.split(",", 1)]
    return " ".join(reversed(parts)).strip() if len(parts) == 2 else name.strip()


class Reader:
    def __init__(self) -> None:
        self.units: list[Unit] = []
        self.themes: list[Theme] = []
        self.opened: dict[str, tuple[int, int]] = {}
        self.names: dict[str, list[str]] = {}
        self.pieces: list[str] | None = None
        self.length = 0
        self.notes: list[Note] = []
        self.verse = False
        self.speaker = ""
        self.section = 0
        self.levels = [""] * 4
        self.headings = [""]

    def position(self) -> tuple[int, int]:
        return len(self.units), self.length if self.pieces is not None else 0

    def add(self, text: str | None) -> None:
        if not text or self.pieces is None:
            return
        text = typography(text)
        if self.verse:
            lines = [
                SPACES.sub(" ", line)
                for line in LINE_ENDS.sub("\n", text).split("\n")
                if line.strip() or "\n" in text
            ]
            text = "\n".join(lines) if "\n" in LINE_ENDS.sub("\n", text) else SPACES.sub(" ", text)
            text = re.sub(r" ?\n[ \n]*", "\n", text)
        else:
            text = SPACES.sub(" ", text)
        last = self.pieces[-1][-1] if self.pieces else " "
        if last in " \n":
            text = text.lstrip(" \n")
        if text:
            self.pieces.append(text)
            self.length += len(text)

    def note(self, element: etree._Element) -> None:
        if self.pieces is None:
            return
        text = flat_text(element)
        word, dash, meaning = text.partition(" — ")
        if dash and meaning:
            self.notes.append(
                Note(self.length, word.strip(), re.sub(r"\s*\[przypis[^\]]*\]", "", meaning).strip())
            )

    def block(self, element: etree._Element, verse: bool) -> None:
        if self.pieces is not None:
            self.inline(element)
            return
        self.pieces, self.length, self.notes, self.verse = [], 0, [], verse
        self.inline(element)
        text = "".join(self.pieces).rstrip()
        if text:
            self.units.append(Unit(text, verse, self.speaker, self.section, self.notes))
        self.pieces, self.length = None, 0

    def inline(self, element: etree._Element) -> None:
        self.add(element.text)
        for child in element:
            self.visit(child)
            self.add(child.tail)

    def visit(self, element: etree._Element) -> None:
        name = name_of(element)
        if not name or name in SKIPPED:
            return
        if name in NOTES:
            self.note(element)
        elif name == "begin":
            self.opened[element.get("id", "")[1:]] = self.position()
        elif name == "motyw":
            names = [part.strip() for part in flat_text(element).split(",")]
            self.names[element.get("id", "")[1:]] = [part for part in names if part]
        elif name == "end":
            key = element.get("id", "")[1:]
            start = self.opened.pop(key, None)
            if start is not None:
                self.themes.extend(Theme(theme, start, self.position()) for theme in self.names.get(key, []))
        elif name in HEADINGS:
            level = HEADINGS[name]
            self.levels[level:] = [visible_text(element).rstrip(" ."), *[""] * (3 - level)]
            self.headings.append(" · ".join(part for part in self.levels if part))
            self.section += 1
            self.speaker = ""
        elif name == "naglowek_osoba":
            self.inline(element)
            self.speaker = visible_text(element)
        elif name == "didaskalia":
            speaker, self.speaker = self.speaker, ""
            self.block(element, False)
            self.speaker = speaker
        elif name in PROSE:
            self.block(element, False)
        elif name in VERSE:
            self.block(element, True)
        else:
            self.inline(element)


def values(root: etree._Element, name: str) -> list[str]:
    return [" ".join("".join(node.itertext()).split()) for node in root.iter(f"{DC}{name}") if node.text]


def first(root: etree._Element, name: str) -> str:
    return next(iter(values(root, name)), "")


def read_work(slug: str, content: bytes) -> Work:
    root = etree.fromstring(content, etree.XMLParser(recover=True, resolve_entities=False, huge_tree=True))
    reader = Reader()
    for child in root:
        reader.visit(child)
    parent = first(root, "relation.isPartOf").rstrip("/").rsplit("/", 1)[-1]
    return Work(
        slug=slug,
        title=typography(first(root, "title")),
        authors=[natural_name(name) for name in values(root, "creator")],
        translators=[natural_name(name) for name in values(root, "contributor.translator")],
        epoch=", ".join(values(root, "subject.period")),
        kind=", ".join(values(root, "subject.type")),
        genre=", ".join(values(root, "subject.genre")),
        language=first(root, "language"),
        rights=first(root, "rights"),
        parent=parent,
        summary="\n".join(visible_text(part) for block in root.iter("abstrakt") for part in block),
        headings=reader.headings,
        units=reader.units,
        themes=reader.themes,
    )
