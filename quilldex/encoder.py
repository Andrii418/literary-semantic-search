from collections.abc import Callable, Iterable
from pathlib import Path

import numpy as np
import torch
from tokenizers import Tokenizer
from transformers import BertModel
from transformers.utils import logging

QUERY = "query: "
PASSAGE = "passage: "
LONGEST = 160
START, PAD, END = 0, 1, 2

logging.set_verbosity_error()
logging.disable_progress_bar()


def one_line(text: str) -> str:
    return " ".join(text.split())


class Encoder(torch.nn.Module):
    def __init__(self, body: BertModel, tokenizer: Tokenizer) -> None:
        super().__init__()
        self.body = body
        self.tokenizer = tokenizer
        self.tokenizer.no_padding()
        self.tokenizer.no_truncation()
        self.prefixes = {
            prefix: [START, *self.tokenizer.encode(prefix.strip(), add_special_tokens=False).ids]
            for prefix in (QUERY, PASSAGE)
        }

    @classmethod
    def load(cls, folder: Path) -> "Encoder":
        body = BertModel.from_pretrained(folder, dtype=torch.float32, add_pooling_layer=False)
        return cls(body, Tokenizer.from_file(str(folder / "tokenizer.json")))

    def save(self, folder: Path) -> None:
        folder.mkdir(parents=True, exist_ok=True)
        self.body.save_pretrained(folder, safe_serialization=True)
        self.tokenizer.save(str(folder / "tokenizer.json"))

    @property
    def size(self) -> int:
        return self.body.config.hidden_size

    def row(self, tokens: Iterable[int], prefix: str) -> list[int]:
        head = self.prefixes[prefix]
        return [*head, *list(tokens)[: LONGEST - len(head) - 1], END]

    def rows(self, texts: list[str], prefix: str) -> list[list[int]]:
        encodings = self.tokenizer.encode_batch_fast(
            [one_line(text) for text in texts], add_special_tokens=False
        )
        return [self.row(encoding.ids, prefix) for encoding in encodings]

    def batch(self, rows: list[list[int]]) -> tuple[torch.Tensor, torch.Tensor]:
        width = max(map(len, rows))
        ids = np.full((len(rows), width), PAD, dtype=np.int64)
        for number, row in enumerate(rows):
            ids[number, : len(row)] = row
        tensor = torch.from_numpy(ids).to(self.body.device, non_blocking=True)
        return tensor, (tensor != PAD).long()

    def forward(self, ids: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        hidden = self.body(input_ids=ids, attention_mask=mask).last_hidden_state
        return torch.nn.functional.normalize(hidden[:, 0].float(), dim=-1)

    @torch.inference_mode()
    def encode_rows(
        self, count: int, rows: Callable[[int, int], list[list[int]]], output: np.ndarray, budget: int = 32000
    ) -> np.ndarray:
        self.eval()
        device = self.body.device.type
        step = 65536
        for begin in range(0, count, step):
            part = rows(begin, min(count, begin + step))
            order = sorted(range(len(part)), key=lambda number: -len(part[number]))
            block = np.empty((len(part), self.size), dtype=np.float32)
            at = 0
            while at < len(order):
                chosen = order[at : at + max(1, budget // len(part[order[at]]))]
                with torch.autocast(device, dtype=torch.float16, enabled=device == "cuda"):
                    vectors = self(*self.batch([part[number] for number in chosen]))
                block[chosen] = vectors.cpu().numpy()
                at += len(chosen)
            output[begin : begin + len(part)] = block
        return output

    def encode(self, texts: list[str], prefix: str) -> np.ndarray:
        output = np.empty((len(texts), self.size), dtype=np.float32)
        return self.encode_rows(len(texts), lambda begin, end: self.rows(texts[begin:end], prefix), output)
