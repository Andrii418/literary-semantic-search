import gzip
import json

import numpy as np
import pytest

from quilldex.themes import marked_themes, shown_themes
from quilldex.website import (
    CHUNK,
    SEPARATOR,
    catalogue,
    epoch_of,
    licence_of,
    shard_of,
    varints,
    write_pack,
    write_places,
    write_texts,
    write_themes,
    write_words,
)


def read_varints(data: bytes) -> list[int]:
    numbers, last, step, shift = [], 0, 0, 0
    for byte in data:
        step |= (byte & 127) << shift
        shift += 7
        if byte < 128:
            last += step
            numbers.append(last)
            step, shift = 0, 0
    return numbers


def read_shard(data: bytes) -> dict[str, list[int]]:
    size, at, entries = int.from_bytes(data[:2], "little"), 2, []
    for _ in range(size):
        length = data[at]
        term = data[at + 1 : at + 1 + length].decode("utf-8")
        at += 1 + length
        entries.append(
            (
                term,
                int.from_bytes(data[at : at + 4], "little"),
                int.from_bytes(data[at + 4 : at + 8], "little"),
            )
        )
        at += 8
    found = {}
    for term, count, width in entries:
        found[term] = read_varints(data[at : at + width])
        assert len(found[term]) == count
        at += width
    return found


def read_pack(folder, name: str) -> list[bytes]:
    table = np.fromfile(folder / f"{name}-table.bin", dtype=np.uint32).reshape(-1, 3)
    parts = [(folder / f"{name}-{number}.bin").read_bytes() for number in range(table[-1, 0] + 1)]
    return [parts[part][start : start + size] for part, start, size in table.tolist()]


def test_packs_never_cut_a_block_in_two(tmp_path):
    blocks = [bytes([number]) * (number * 7 % 11 + 1) for number in range(40)]
    write_pack(iter(blocks), tmp_path, "sample", size=25)
    assert read_pack(tmp_path, "sample") == blocks
    assert all(path.stat().st_size <= 25 for path in tmp_path.glob("sample-[0-9]*.bin"))


def test_varints_survive_a_round_trip():
    numbers = np.array([0, 1, 127, 128, 16000, 16384, 2_500_000, 300_000_000])
    assert read_varints(varints(numbers)) == numbers.tolist()


def test_shard_numbers_match_the_browser():
    assert [shard_of(term, 1024) for term in ("zazdro", "miłość", "a")] == [277, 288, 300]


def test_word_files_point_to_every_passage(tmp_path):
    lengths = write_words(iter(["Rzeka płynie", "Dom nad rzeką", "Rzeka i rzeka"]), tmp_path)
    assert lengths.tolist() == [2, 3, 3]
    shard = read_shard(read_pack(tmp_path, "words")[shard_of("rzeka")])
    assert shard["rzeka"] == [0, 2]


def test_text_files_hold_equal_groups(tmp_path):
    texts = [f"fragment {number}" for number in range(CHUNK + 5)]
    write_texts(texts, tmp_path)
    parts = [
        gzip.decompress(block).decode("utf-8").split(SEPARATOR) for block in read_pack(tmp_path, "texts")
    ]
    assert [len(part) for part in parts] == [CHUNK, 5]
    assert [text for part in parts for text in part] == texts


def test_places_follow_the_layout_read_by_the_browser(store, tmp_path):
    numbers = np.flatnonzero(store.library)
    marked = marked_themes(store, numbers, shown_themes(store, numbers)[1])
    write_places(store, numbers, marked, np.array([9, 8, 7], dtype=np.uint8), tmp_path / "places.bin")
    data = (tmp_path / "places.bin").read_bytes()
    count = len(numbers)
    assert np.frombuffer(data, np.uint16, count).tolist() == [0, 1, 0]
    values = (len(data) - 4 * count) // 2
    assert np.frombuffer(data, np.uint8, count, 2 * count + 2 * values).tolist() == [2, 1, 1]
    assert np.frombuffer(data, np.uint8, count, 3 * count + 2 * values).tolist() == [9, 8, 7]


def test_motif_vectors_fit_in_single_bytes(tmp_path):
    write_themes(np.array([[0.5, -2.0], [1.0, 0.0]]), tmp_path / "themes.bin")
    assert np.fromfile(tmp_path / "themes.bin", dtype=np.int8).tolist() == [32, -127, 64, 0]


def test_catalogue_lists_works_in_passage_order(store):
    numbers = np.flatnonzero(store.library)
    names, _ = shown_themes(store, numbers)
    content = catalogue(store, numbers, names, {"Rzeka": "River"})
    assert [(work["slug"], work["passages"]) for work in content["works"]] == [("rzeka", 2), ("lektura", 1)]
    assert content["works"][1]["school"]
    assert {"pl": "Rzeka", "en": "River"} in content["themes"]
    json.dumps(content)


@pytest.mark.parametrize(
    ("raw", "clean"),
    [
        ("Domena publiczna - Bolesław Prus zm. 1912", "domena publiczna"),
        ("Licencja Wolnej Sztuki 1.3", "Licencja Wolnej Sztuki 1.3"),
        ("Creative Commons Uznanie autorstwa - Na tych samych warunkach 3.0 PL", "CC BY-SA 3.0"),
        ("Creative Commons Uznanie autorstwa 4.0", "CC BY 4.0"),
    ],
)
def test_licence_names(raw, clean):
    assert licence_of(raw) == clean


def test_epoch_names():
    assert epoch_of("Romantyzm, Pozytywizm") == "Romantyzm, Pozytywizm"
    assert epoch_of("Wspołczesność") == "Współczesność"
    assert epoch_of("nie dotyczy") == ""
