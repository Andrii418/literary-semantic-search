import argparse
import json
import sys
from collections.abc import Callable, Iterator
from pathlib import Path

import numpy as np

from quilldex.store import Store, build_store, read_lines

DATA = Path("data")
STORE = DATA / "store"
BENCHMARK = Path("benchmark")
WEBSITE = Path("web/public/data")
PORTRAITS = Path("web/src/portraits")
CREDITS = Path("licences/portraits.md")
VOCABULARY = 36000
SHARES = (0.4, 0.6, 0.8, 1.0)


def download(options: argparse.Namespace) -> None:
    from quilldex.library import download_books, download_model

    DATA.mkdir(exist_ok=True)
    print(download_books(DATA))
    download_model(DATA / "base")


def corpus(options: argparse.Namespace) -> None:
    from quilldex.passages import build_corpus

    print(build_corpus(DATA))
    print(build_store(DATA))


def english_texts() -> Iterator[str]:
    from quilldex.markup import read_work

    for work in read_lines(DATA / "corpus.jsonl"):
        if work["language"] == "eng":
            path = DATA / "books" / f"{work['slug']}.xml"
            for unit in read_work(work["slug"], path.read_bytes()).units:
                yield unit.text


def trim(options: argparse.Namespace) -> None:
    from tokenizers import Tokenizer

    from quilldex.tokens import build_tokens
    from quilldex.vocabulary import combined_usage, token_usage, trim_model

    store = Store(STORE)
    tokenizer = Tokenizer.from_file(str(DATA / "base" / "tokenizer.json"))
    size = tokenizer.get_vocab_size()
    usage = combined_usage(
        [
            (token_usage(tokenizer, store.texts(range(0, len(store), 4)), size), 1.0),
            (token_usage(tokenizer, (note[3] for note in store.notes()), size), 1.5),
            (token_usage(tokenizer, english_texts(), size), 0.7),
        ]
    )
    print(trim_model(DATA / "base", DATA / "trimmed", usage, VOCABULARY, ["query:", "passage:"]))
    tokenizer = Tokenizer.from_file(str(DATA / "trimmed" / "tokenizer.json"))
    print(build_tokens(store, tokenizer, STORE))


def encode(options: argparse.Namespace) -> None:
    from quilldex.encoder import PASSAGE, Encoder
    from quilldex.tokens import Tokens

    store, tokens = Store(STORE), Tokens(STORE)
    numbers = np.arange(len(store)) if options.everything else np.flatnonzero(store.library)
    encoder = Encoder.load(DATA / options.model).to("cuda")
    (DATA / "vectors").mkdir(exist_ok=True)
    np.save(DATA / "vectors" / f"{options.name}_numbers.npy", numbers)
    output = np.lib.format.open_memmap(
        DATA / "vectors" / f"{options.name}.npy",
        mode="w+",
        dtype=np.float16,
        shape=(len(numbers), encoder.size),
    )
    encoder.encode_rows(
        len(numbers),
        lambda begin, end: [encoder.row(tokens[number], PASSAGE) for number in numbers[begin:end]],
        output,
    )
    output.flush()


def saved_vectors(name: str, total: int) -> Callable[[np.ndarray], np.ndarray]:
    values = np.load(DATA / "vectors" / f"{name}.npy", mmap_mode="r")
    places = np.full(total, -1, dtype=np.int64)
    numbers = np.load(DATA / "vectors" / f"{name}_numbers.npy")
    places[numbers] = np.arange(len(numbers))

    def pick(wanted: np.ndarray) -> np.ndarray:
        found = places[wanted]
        result = np.zeros((len(wanted), values.shape[1]), dtype=np.float32)
        result[found >= 0] = values[found[found >= 0]]
        return result

    return pick


def pairs(store: Store):
    from quilldex.evaluation import described_passages
    from quilldex.pairs import Pairs

    _, gold = described_passages(store, BENCHMARK / "tuning.json")
    return Pairs(store, np.unique([gold - 1, gold, gold + 1]))


def label(options: argparse.Namespace) -> None:
    from quilldex.encoder import QUERY, Encoder

    store = Store(STORE)
    maker = pairs(store)
    encoder = Encoder.load(DATA / options.model).to("cuda")
    vectors = saved_vectors(options.name, len(store))
    for kind, items in (("summary", maker.summaries), ("heading", maker.headings)):
        maker.label(kind, encoder.encode([item[-1] for item in items], QUERY), vectors)
    maker.save_labels(DATA / f"labels_{options.name}.npz")


def train(options: argparse.Namespace) -> None:
    from quilldex.encoder import Encoder
    from quilldex.tokens import Tokens
    from quilldex.training import Training

    store = Store(STORE)
    maker = pairs(store)
    maker.load_labels(DATA / f"labels_{options.labels}.npz")
    encoder = Encoder.load(DATA / options.model).to("cuda")
    training = Training(encoder, maker, Tokens(STORE), options.steps, options.rate, seed=options.seed)
    point = DATA / f"{options.name}.point"
    if point.exists():
        training.restore(point)
    total = 0.0
    for loss in training.run():
        total += loss
        if training.step % 50 == 0:
            print(f"{training.step}/{options.steps} loss {total / 50:.3f}", flush=True)
            total = 0.0
        if training.step % 100 == 0:
            training.save(point)
    encoder.save(DATA / options.name)
    point.unlink(missing_ok=True)


def tune(options: argparse.Namespace) -> None:
    from safetensors.torch import load_file

    from quilldex.encoder import Encoder
    from quilldex.measure import TuningSet
    from quilldex.tokens import Tokens
    from quilldex.training import blended

    known = TuningSet(Store(STORE), Tokens(STORE), BENCHMARK / "tuning.json")
    encoder = Encoder.load(DATA / options.start).to("cuda")
    start = load_file(DATA / options.start / "model.safetensors")
    end = load_file(DATA / options.model / "model.safetensors")
    for share in options.shares:
        encoder.body.load_state_dict(blended(start, end, share))
        print(share, {name: round(value, 3) for name, value in known.scores(encoder).items()}, flush=True)


def blend(options: argparse.Namespace) -> None:
    from safetensors.torch import load_file

    from quilldex.encoder import Encoder
    from quilldex.training import blended

    encoder = Encoder.load(DATA / options.start)
    start = load_file(DATA / options.start / "model.safetensors")
    end = load_file(DATA / options.model / "model.safetensors")
    encoder.body.load_state_dict(blended(start, end, options.share))
    encoder.save(DATA / options.name)


def quotes(options: argparse.Namespace) -> None:
    from quilldex.evaluation import quote_rows

    rows = quote_rows(Store(STORE), 200, 7)
    (BENCHMARK / "quotes.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n"
    )


def keyword_scores(store: Store, numbers: np.ndarray) -> dict[str, dict[str, float]]:
    from quilldex.evaluation import described_passages, ranking_scores
    from quilldex.keywords import STEM, KeywordIndex

    rows, gold = described_passages(store, BENCHMARK / "descriptions.json")
    chosen = [place for place, row in enumerate(rows) if row["language"] == "pl"]
    asked = [rows[place]["query"] for place in chosen]
    index = KeywordIndex((store.text(int(number)) for number in numbers), asked, lambda word: word[:STEM])
    ranks = []
    for query, source in zip(asked, np.searchsorted(numbers, gold[chosen]), strict=True):
        scores = index.scores(query)
        ranks.append((scores > scores[source]).sum() if scores[source] > 0 else len(numbers))
    return {"descriptions_pl": ranking_scores(np.array(ranks))}


def measure(options: argparse.Namespace) -> None:
    from quilldex.encoder import Encoder
    from quilldex.measure import Vectors, recognition
    from quilldex.measure import measure as measured

    store = Store(STORE)
    path = DATA / "results.json"
    results = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if options.name == "words":
        results["words"] = keyword_scores(store, np.flatnonzero(store.library))
    else:
        numbers = np.load(DATA / "vectors" / f"{options.name}_numbers.npy")
        values = np.load(DATA / "vectors" / f"{options.name}.npy", mmap_mode="r")
        inside = store.library[numbers]
        if not inside.all():
            numbers, values = numbers[inside], values[inside]
        vectors = Vectors(numbers, values, len(store))
        encoder = Encoder.load(DATA / options.model).to("cuda")
        results[options.name] = measured(store, encoder, vectors, BENCHMARK / "descriptions.json")
        results[options.name]["recognition"] = recognition(store, encoder, numbers, values)
    path.write_text(json.dumps(results, indent=1), encoding="utf-8", newline="\n")
    print(json.dumps(results[options.name], indent=1))


def search(options: argparse.Namespace) -> None:
    from quilldex.encoder import QUERY, Encoder
    from quilldex.search import Library

    store = Store(STORE)
    numbers = np.load(DATA / "vectors" / f"{options.model}_numbers.npy")
    values = np.load(DATA / "vectors" / f"{options.model}.npy", mmap_mode="r")
    library = Library(store, numbers, values)
    query = Encoder.load(DATA / options.model).encode([options.text], QUERY)[0]
    for place, found in enumerate(
        library.best(query, options.count, library.allowed(options.author, options.school)), 1
    ):
        source = ", ".join(part for part in (found.author, found.title, found.heading) if part)
        print(f"\n{place}. {source}\n{found.text}\n{found.address}")


def website(options: argparse.Namespace) -> None:
    from quilldex import website as site
    from quilldex.compress import build_index, export_model
    from quilldex.encoder import QUERY, Encoder
    from quilldex.themes import marked_themes, shown_themes, theme_vectors

    store = Store(STORE)
    numbers = np.load(DATA / "vectors" / f"{options.name}_numbers.npy")
    values = np.load(DATA / "vectors" / f"{options.name}.npy", mmap_mode="r")
    folder = site.cleared(WEBSITE)
    owners = np.unique(store.work[numbers], return_inverse=True)[1]
    index = build_index(values, owners, options.parts, options.details)
    site.write_index(index, folder)
    encoder = Encoder.load(DATA / options.model).to("cuda")
    names, table = shown_themes(store, numbers)
    marked = marked_themes(store, numbers, table)
    vectors = theme_vectors(values, marked, encoder.encode(names, QUERY))
    site.write_themes(vectors @ index.rotation.cpu().numpy(), folder / "themes.bin")
    export_model(encoder, index.rotation, folder / "model.onnx")
    site.write_vocabulary(DATA / options.model / "tokenizer.json", folder / "vocabulary.json")
    english = json.loads(Path(__file__).with_name("themes_en.json").read_text(encoding="utf-8"))
    content = site.catalogue(store, numbers, names, english)
    (folder / "catalogue.json").write_text(
        json.dumps(content, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    lengths = site.write_words(store.texts(numbers), folder)
    site.write_places(store, numbers, marked, lengths, folder / "places.bin")
    site.write_texts(store.texts(numbers), folder)
    counts = {
        "passages": len(numbers),
        "works": len(content["works"]),
        "dimensions": values.shape[1],
        "parts": options.parts,
        "details": options.details,
    }
    print(site.write_manifest(folder, counts))


def portraits(options: argparse.Namespace) -> None:
    from quilldex.portraits import build

    print(build(DATA / "portraits", PORTRAITS, CREDITS, options.contact))


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m quilldex")
    commands = parser.add_subparsers(dest="command", required=True)

    def add(action: Callable[[argparse.Namespace], None], text: str) -> argparse.ArgumentParser:
        command = commands.add_parser(action.__name__, help=text)
        command.set_defaults(action=action)
        return command

    add(download, "download the books and the base model")
    add(corpus, "cut the books into passages")
    add(trim, "keep only the word pieces that the books need")
    command = add(encode, "turn passages into vectors")
    command.add_argument("model")
    command.add_argument("name")
    command.add_argument("--everything", action="store_true")
    command = add(label, "match summaries and chapter titles with passages")
    command.add_argument("model")
    command.add_argument("name")
    command = add(train, "train the model")
    command.add_argument("model")
    command.add_argument("labels")
    command.add_argument("name")
    command.add_argument("--steps", type=int, default=900)
    command.add_argument("--rate", type=float, default=5e-5)
    command.add_argument("--seed", type=int, default=1)
    command = add(tune, "compare blends of two models on the tuning set")
    command.add_argument("start")
    command.add_argument("model")
    command.add_argument("--shares", type=float, nargs="+", default=SHARES)
    command = add(blend, "save a blend of two models")
    command.add_argument("start")
    command.add_argument("model")
    command.add_argument("share", type=float)
    command.add_argument("name")
    add(quotes, "draw the quotes for the quote check test")
    command = add(measure, "measure search quality on the test set")
    command.add_argument("model")
    command.add_argument("name")
    command = add(search, "find passages that match a description")
    command.add_argument("text")
    command.add_argument("--count", type=int, default=5)
    command.add_argument("--author", default="")
    command.add_argument("--school", action="store_true", help="only school readings")
    command.add_argument("--model", default="final")
    command = add(website, "write the files that the website downloads")
    command.add_argument("model")
    command.add_argument("name")
    command.add_argument("--parts", type=int, default=48)
    command.add_argument("--details", type=int, default=96)
    command = add(portraits, "download the portraits of authors and draw them in the website's colours")
    command.add_argument("--contact", default="", help="e-mail or website for Wikimedia Commons")
    options = parser.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    options.action(options)


if __name__ == "__main__":
    main()
