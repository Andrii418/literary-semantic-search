import json
import string
from collections.abc import Iterable, Iterator
from itertools import islice
from pathlib import Path

import numpy as np
from tokenizers import Tokenizer

SPECIAL = 4
SPACE = "▁"
BASIC = set(string.ascii_letters + string.digits + string.punctuation + "ąćęłńóśźżĄĆĘŁŃÓŚŹŻ„”“’‘–—…«»")


def chunks(texts: Iterable[str], size: int) -> Iterator[list[str]]:
    source = iter(texts)
    while block := list(islice(source, size)):
        yield block


def token_usage(tokenizer: Tokenizer, texts: Iterable[str], size: int) -> np.ndarray:
    usage = np.zeros(size, dtype=np.int64)
    tokenizer.no_padding()
    tokenizer.no_truncation()
    for block in chunks(texts, 20000):
        for encoding in tokenizer.encode_batch_fast(block, add_special_tokens=False):
            np.add.at(usage, encoding.ids, 1)
    return usage


def combined_usage(parts: Iterable[tuple[np.ndarray, float]]) -> np.ndarray:
    return sum(weight * counts / counts.sum() for counts, weight in parts)


def choose_tokens(pieces: list[list], usage: np.ndarray, size: int, needed: Iterable[int] = ()) -> list[int]:
    kept = {*range(SPECIAL), *needed}
    for number, (piece, _) in enumerate(pieces[SPECIAL:], SPECIAL):
        letters = piece.replace(SPACE, "")
        if len(letters) <= 1 and (usage[number] > 0 or letters in BASIC):
            kept.add(number)
    for number in np.argsort(-usage, kind="stable"):
        if len(kept) >= size or usage[number] == 0:
            break
        if number < len(pieces):
            kept.add(int(number))
    return sorted(kept)


def trimmed_tokenizer(source: Path, kept: list[int]) -> Tokenizer:
    data = json.loads(source.read_text(encoding="utf-8"))
    pieces = data["model"]["vocab"]
    data["model"]["vocab"] = [pieces[number] for number in kept]
    data["added_tokens"] = [token for token in data["added_tokens"] if token["id"] < SPECIAL]
    data["truncation"] = None
    data["padding"] = None
    return Tokenizer.from_str(json.dumps(data, ensure_ascii=False))


def trim_model(base: Path, target: Path, usage: np.ndarray, size: int, prefixes: Iterable[str]) -> int:
    import torch
    from transformers import BertModel

    pieces = json.loads((base / "tokenizer.json").read_text(encoding="utf-8"))["model"]["vocab"]
    tokenizer = Tokenizer.from_file(str(base / "tokenizer.json"))
    needed = {
        number for prefix in prefixes for number in tokenizer.encode(prefix, add_special_tokens=False).ids
    }
    kept = choose_tokens(pieces, usage, size, needed)
    model = BertModel.from_pretrained(base, dtype=torch.float32, add_pooling_layer=False)
    old = model.get_input_embeddings().weight.data
    table = torch.nn.Embedding(len(kept), old.shape[1], padding_idx=1)
    table.weight.data.copy_(old[torch.tensor(kept)])
    model.set_input_embeddings(table)
    model.config.vocab_size = len(kept)
    model.config.pad_token_id = 1
    target.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(target, safe_serialization=True)
    trimmed_tokenizer(base / "tokenizer.json", kept).save(str(target / "tokenizer.json"))
    return len(kept)
