import json
from pathlib import Path

import httpx
import numpy as np
import pytest
from PIL import Image

from quilldex.portraits import SIZE, SOURCES, addresses, client, colored, credits, download, portrait, slug

ROOT = Path(__file__).parents[1]
sources = json.loads(SOURCES.read_text(encoding="utf-8"))


def test_names_become_file_names():
    assert slug("Stanisław Ignacy Witkiewicz") == "stanislaw-ignacy-witkiewicz"
    assert slug("Tadeusz Boy-Żeleński") == "tadeusz-boy-zelenski"
    assert slug("Łukasz Górnicki") == "lukasz-gornicki"


def test_every_source_has_exactly_one_picture():
    names = [slug(source["author"]) for source in sources]
    assert len(set(names)) == len(names)
    assert {path.stem for path in (ROOT / "web/src/portraits").glob("*.webp")} == set(names)


def test_pictures_have_one_size():
    for path in (ROOT / "web/src/portraits").glob("*.webp"):
        with Image.open(path) as image:
            assert image.size == SIZE


def test_crops_stay_inside_the_picture():
    for source in sources:
        left, top, width = source["crop"]
        assert min(left, top) >= 0, source["author"]
        assert 0 < width <= 1.001 - left, source["author"]


def test_list_of_sources_is_up_to_date():
    assert (ROOT / "licences/portraits.md").read_text(encoding="utf-8") == credits(sources)


def test_light_places_stay_lighter_than_dark_ones():
    row = np.asarray(colored(np.linspace(0, 1, 40)[np.newaxis]), dtype=int).sum(axis=2)[0]
    assert (np.diff(row) >= 0).all()
    assert row[-1] > 3 * row[0]


def test_portrait_keeps_its_shape():
    tones = np.random.default_rng(1).integers(0, 255, (300, 260), dtype=np.uint8)
    drawn = portrait(Image.fromarray(tones), [0.1, 0.05, 0.8])
    assert drawn.size == SIZE
    assert drawn.mode == "RGB"


def test_downloads_say_who_to_contact(tmp_path):
    with client("someone@example.org") as web:
        assert "someone@example.org" in web.headers["User-Agent"]
    with pytest.raises(SystemExit, match="--contact"):
        download(sources[:1], tmp_path, "")
    (tmp_path / slug(sources[0]["author"])).touch()
    download(sources[:1], tmp_path, "")


def test_addresses_belong_to_the_names_that_were_asked_for():
    def answer(request: httpx.Request) -> httpx.Response:
        assert request.url.params["titles"] == "File:jan_Kowalski.jpg|File:Brak.jpg"
        assert request.url.params["iiurlwidth"] == "330"
        found = {"title": "File:Jan Kowalski.jpg", "imageinfo": [{"thumburl": "https://example.org/330.jpg"}]}
        content = {
            "normalized": [{"from": "File:jan_Kowalski.jpg", "to": "File:Jan Kowalski.jpg"}],
            "pages": [found, {"title": "File:Brak.jpg", "missing": True}],
        }
        return httpx.Response(200, json={"query": content})

    with httpx.Client(transport=httpx.MockTransport(answer)) as web:
        assert addresses(web, ["jan_Kowalski.jpg", "Brak.jpg"], 330) == {
            "jan_Kowalski.jpg": "https://example.org/330.jpg"
        }
