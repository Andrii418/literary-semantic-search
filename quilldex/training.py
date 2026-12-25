import math
import queue
import threading
from collections.abc import Callable, Iterator
from pathlib import Path

import numpy as np
import torch

from quilldex.encoder import PASSAGE, QUERY, Encoder
from quilldex.pairs import Pair, Pairs
from quilldex.tokens import Tokens

PLAN = {"theme": 92, "sentence": 72, "note": 24, "summary": 52, "heading": 16}
TEMPERATURE = 0.02


class Batch:
    def __init__(self, pairs: list[Pair], maker: Pairs, encoder: Encoder, tokens: Tokens) -> None:
        store = maker.store
        self.kinds = [pair.kind for pair in pairs]
        self.queries = encoder.rows([pair.query for pair in pairs], QUERY)
        written = [pair for pair in pairs if isinstance(pair.passage, str)]
        ready = iter(encoder.rows([pair.passage for pair in written], PASSAGE) if written else [])
        self.passages = [
            next(ready) if isinstance(pair.passage, str) else encoder.row(tokens[pair.passage], PASSAGE)
            for pair in pairs
        ]
        extra = [(place, number) for place, pair in enumerate(pairs) for number in pair.against]
        self.passages += [encoder.row(tokens[number], PASSAGE) for _, number in extra]
        numbers = np.array([pair.number for pair in pairs] + [number for _, number in extra])
        works = store.work[numbers]
        count = len(pairs)
        same_work = works[:count, None] == works[None, :]
        blocked = same_work & (np.abs(numbers[:count, None] - numbers[None, :]) <= 1)
        whole = np.array([pair.kind in ("summary", "heading") for pair in pairs])
        blocked |= same_work & whole[:, None]
        asked = np.zeros((count, len(store.themes)), dtype=np.float32)
        for place, pair in enumerate(pairs):
            asked[place, list(pair.themes)] = 1
        present = np.zeros((len(numbers), len(store.themes)), dtype=np.float32)
        for place, number in enumerate(numbers):
            present[place, store.themes_of(int(number))] = 1
        thematic = asked.any(1)
        blocked |= thematic[:, None] & (((asked @ present.T) > 0) | ~maker.annotated[works][None, :])
        for column, (place, _) in enumerate(extra, count):
            blocked[place, column] = False
        blocked[np.arange(count), np.arange(count)] = False
        self.blocked = torch.from_numpy(blocked)


def contrast(queries: torch.Tensor, passages: torch.Tensor, blocked: torch.Tensor) -> torch.Tensor:
    count = len(queries)
    scores = (queries @ passages.T / TEMPERATURE).masked_fill(blocked, -1e4)
    target = torch.arange(count, device=scores.device)
    forward = torch.nn.functional.cross_entropy(scores, target)
    backward = torch.nn.functional.cross_entropy(scores[:, :count].T, target)
    return forward + 0.5 * backward


def packed(rows: list[list[int]], budget: int) -> Iterator[list[int]]:
    order = sorted(range(len(rows)), key=lambda number: -len(rows[number]))
    at = 0
    while at < len(order):
        size = max(1, budget // len(rows[order[at]]))
        yield order[at : at + size]
        at += size


def prepared(make: Callable[[], Batch], count: int, ahead: int = 6) -> Iterator[Batch]:
    ready: queue.Queue = queue.Queue(ahead)

    def work() -> None:
        try:
            for _ in range(count):
                ready.put(make())
        except Exception as error:
            ready.put(error)

    threading.Thread(target=work, daemon=True).start()
    for _ in range(count):
        item = ready.get()
        if isinstance(item, Exception):
            raise item
        yield item


class Training:
    def __init__(
        self,
        encoder: Encoder,
        maker: Pairs,
        tokens: Tokens,
        steps: int,
        rate: float = 5e-5,
        budget: int = 3000,
        seed: int = 1,
    ) -> None:
        self.encoder, self.maker, self.tokens = encoder, maker, tokens
        self.steps, self.budget, self.seed, self.step = steps, budget, seed, 0
        self.prepare(encoder.body)
        named = [(name, value) for name, value in encoder.body.named_parameters() if value.requires_grad]
        plain = [value for _, value in named if value.ndim < 2]
        decayed = [value for _, value in named if value.ndim >= 2]
        groups = [{"params": decayed, "weight_decay": 0.01}, {"params": plain, "weight_decay": 0.0}]
        self.optimiser = torch.optim.AdamW(groups, lr=rate, fused=True)
        self.schedule = torch.optim.lr_scheduler.LambdaLR(self.optimiser, self.pace)
        self.scaler = torch.amp.GradScaler("cuda")

    @staticmethod
    def prepare(body: torch.nn.Module) -> None:
        body.embeddings.requires_grad_(False)
        for module in body.modules():
            if isinstance(module, torch.nn.Dropout):
                module.p = 0.0
        body.config.use_cache = False
        body.activation_checkpointing_enable({"use_reentrant": False})
        body.train()

    def pace(self, step: int) -> float:
        warm = max(20, self.steps // 15)
        return min((step + 1) / warm, 0.02 + 0.49 * (1 + math.cos(math.pi * min(1, step / self.steps))))

    def run(self) -> Iterator[float]:
        self.maker.random = np.random.default_rng([self.seed, self.step])
        batches = prepared(
            lambda: Batch(self.maker.batch(PLAN), self.maker, self.encoder, self.tokens),
            self.steps - self.step,
        )
        for batch in batches:
            loss = self.update(batch)
            self.step += 1
            yield loss

    def update(self, batch: Batch) -> float:
        encoder, device = self.encoder, self.encoder.body.device
        rows = batch.queries + batch.passages
        vectors = torch.empty(len(rows), encoder.size, device=device)
        with torch.no_grad(), torch.autocast("cuda", dtype=torch.float16):
            for part in packed(rows, self.budget * 2):
                vectors[part] = encoder(*encoder.batch([rows[number] for number in part]))
        vectors.requires_grad_()
        count = len(batch.queries)
        loss = contrast(vectors[:count], vectors[count:], batch.blocked.to(device))
        loss.backward()
        for part in packed(rows, self.budget):
            with torch.autocast("cuda", dtype=torch.float16):
                output = encoder(*encoder.batch([rows[number] for number in part]))
            self.scaler.scale((output * vectors.grad[part]).sum()).backward()
        self.scaler.unscale_(self.optimiser)
        torch.nn.utils.clip_grad_norm_(encoder.body.parameters(), 1.0)
        self.scaler.step(self.optimiser)
        self.scaler.update()
        self.optimiser.zero_grad(set_to_none=True)
        self.schedule.step()
        return loss.item()

    def save(self, path: Path) -> None:
        state = {
            "step": self.step,
            "body": self.encoder.body.state_dict(),
            "optimiser": self.optimiser.state_dict(),
            "schedule": self.schedule.state_dict(),
            "scaler": self.scaler.state_dict(),
        }
        fresh = path.with_suffix(".new")
        torch.save(state, fresh)
        fresh.replace(path)

    def restore(self, path: Path) -> None:
        state = torch.load(path, map_location="cpu", mmap=True, weights_only=True)
        self.step = state["step"]
        self.encoder.body.load_state_dict(state["body"])
        self.optimiser.load_state_dict(state["optimiser"])
        self.schedule.load_state_dict(state["schedule"])
        self.scaler.load_state_dict(state["scaler"])


def blended(
    start: dict[str, torch.Tensor], end: dict[str, torch.Tensor], share: float
) -> dict[str, torch.Tensor]:
    return {name: start[name] + share * (end[name] - start[name]) for name in end}
