import re
from collections.abc import Iterator

from quilldex.passages import sentences
from quilldex.store import Store

ABOUT_BOOK = re.compile(
    r"\b(?:autor|powieś|utw[oó]r|dramat|komedi|tragedi|opowiadani|nowel|wiersz|poemat|poezj|liryk|proz[aąyęo]|"
    r"tekst|fabuł|narrat|narracj|książ|tom(?:u|ie|ik|iku)?\b|wydan|opublik|publik|napisa|pisar|literat|"
    r"literac|czyteln|krytyk|gatun|styl|twórc|poet|epok|romantyz|pozytywiz|modernis|młodopolsk|przekła|tłumacz|"
    r"serii|cykl|dzieł|zbior|zbiór|ekraniz|adaptac|inspirac|bibliot|akcj|bohater\w* literack|lektur|publiczn|"
    r"premier|scenicz|debiut|recenz|współczesn|stuleci|wiek[ui]\b|lat(?:ach)? \d)",
    re.IGNORECASE,
)


def told_events(summary: str) -> Iterator[str]:
    for paragraph in summary.split("\n"):
        for begin, end in sentences(paragraph):
            sentence = " ".join(paragraph[begin:end].split())
            words = sentence.split()
            if 6 <= len(words) <= 45 and not ABOUT_BOOK.search(sentence) and not re.search(r"\d", sentence):
                yield sentence


def summary_sentences(store: Store) -> list[tuple[int, str]]:
    return [
        (number, text) for number, work in enumerate(store.works) for text in told_events(work["summary"])
    ]
