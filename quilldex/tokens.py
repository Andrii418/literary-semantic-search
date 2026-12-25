from pathlib import Path

import numpy as np
from tokenizers import Tokenizer

from quilldex.store import Store
from quilldex.vocabulary import chunks


def one_line(text: str) -> str:
    return " ".join(text.split())


def build_tokens(store: Store, tokenizer: Tokenizer, folder: Path) -> int:
    tokenizer.no_padding()
    tokenizer.no_truncation()
    lengths = []
    with (folder / "tokens.bin").open("wb") as target:
        for block in chunks((one_line(store.text(number)) for number in range(len(store))), 20000):
            for encoding in tokenizer.encode_batch_fast(block, add_special_tokens=False):
                target.write(np.array(encoding.ids, dtype=np.uint16).tobytes())
                lengths.append(len(encoding))
    np.save(folder / "token_offsets.npy", np.concatenate([[0], np.cumsum(lengths)]).astype(np.int64))
    return sum(lengths)


class Tokens:
    def __init__(self, folder: Path) -> None:
        self.data = np.memmap(folder / "tokens.bin", dtype=np.uint16, mode="r")
        self.offsets = np.load(folder / "token_offsets.npy", mmap_mode="r")

    def __getitem__(self, number: int) -> list[int]:
        return self.data[self.offsets[number] : self.offsets[number + 1]].tolist()
