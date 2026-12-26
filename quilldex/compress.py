from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch

from quilldex.encoder import Encoder

CENTROIDS = 256


class Codebooks:
    def __init__(self, rotation: torch.Tensor, centroids: torch.Tensor) -> None:
        self.rotation = rotation
        self.centroids = centroids

    @property
    def parts(self) -> int:
        return self.centroids.shape[0]

    def split(self, rotated: torch.Tensor) -> torch.Tensor:
        return rotated.view(len(rotated), self.parts, -1).transpose(0, 1)

    def assign(self, pieces: torch.Tensor, step: int = 8192) -> torch.Tensor:
        lengths = (self.centroids**2).sum(-1).unsqueeze(1)
        centroids = self.centroids.transpose(1, 2)
        return torch.cat(
            [(lengths - 2 * block @ centroids).argmin(-1) for block in pieces.split(step, dim=1)], dim=1
        )


@dataclass
class Level:
    codes: np.ndarray
    centroids: np.ndarray

    def restored(self) -> np.ndarray:
        parts = np.arange(len(self.centroids))
        return self.centroids[parts, self.codes].reshape(len(self.codes), -1)


@dataclass
class Index:
    rough: Level
    fine: Level
    means: np.ndarray
    scales: np.ndarray
    rotation: torch.Tensor

    def restored(self, owners: np.ndarray) -> np.ndarray:
        means = self.means[owners] * self.scales[owners][:, None]
        return means + self.rough.restored() + self.fine.restored()


def moved_centroids(pieces: torch.Tensor, codes: torch.Tensor, old: torch.Tensor) -> torch.Tensor:
    parts, count, width = pieces.shape
    sums = torch.zeros(parts, CENTROIDS, width, device=pieces.device)
    sums.scatter_add_(1, codes.unsqueeze(-1).expand(-1, -1, width), pieces)
    sizes = torch.zeros(parts, CENTROIDS, device=pieces.device)
    sizes.scatter_add_(1, codes, torch.ones(parts, count, device=pieces.device))
    return torch.where(sizes.unsqueeze(-1) > 0, sums / sizes.clamp(min=1).unsqueeze(-1), old)


def first_centroids(rotated: torch.Tensor, parts: int, generator: torch.Generator) -> torch.Tensor:
    picked = torch.randperm(len(rotated), device=rotated.device, generator=generator)[:CENTROIDS]
    return rotated[picked].view(CENTROIDS, parts, -1).transpose(0, 1).contiguous()


def learn_centroids(rotated: torch.Tensor, parts: int, rounds: int = 25, seed: int = 1) -> Codebooks:
    generator = torch.Generator(device=rotated.device).manual_seed(seed)
    same = torch.eye(rotated.shape[1], device=rotated.device)
    books = Codebooks(same, first_centroids(rotated, parts, generator))
    pieces = books.split(rotated)
    for _ in range(rounds):
        books.centroids = moved_centroids(pieces, books.assign(pieces), books.centroids)
    return books


def learn_codebooks(vectors: torch.Tensor, parts: int, rounds: int = 30, seed: int = 1) -> Codebooks:
    count, size = vectors.shape
    generator = torch.Generator(device=vectors.device).manual_seed(seed)
    rotation = torch.linalg.qr(torch.randn(size, size, device=vectors.device, generator=generator))[0]
    books = Codebooks(rotation, first_centroids(vectors @ rotation, parts, generator))
    order = torch.arange(parts, device=vectors.device).unsqueeze(1)
    for _ in range(rounds):
        pieces = books.split(vectors @ books.rotation)
        codes = books.assign(pieces)
        books.centroids = moved_centroids(pieces, codes, books.centroids)
        close = books.centroids[order, codes].transpose(0, 1).reshape(count, size)
        left, _, right = torch.linalg.svd(vectors.T @ close)
        books.rotation = left @ right
    pieces = books.split(vectors @ books.rotation)
    for _ in range(8):
        books.centroids = moved_centroids(pieces, books.assign(pieces), books.centroids)
    return books


def blocks(
    values: np.ndarray, owners: torch.Tensor, step: int = 65536
) -> Iterator[tuple[int, torch.Tensor, torch.Tensor]]:
    for begin in range(0, len(values), step):
        block = torch.from_numpy(np.array(values[begin : begin + step], dtype=np.float32))
        yield begin, block.to(owners.device), owners[begin : begin + step]


def work_means(values: np.ndarray, owners: torch.Tensor) -> torch.Tensor:
    total = torch.zeros(int(owners.max()) + 1, values.shape[1], device=owners.device)
    for _, block, own in blocks(values, owners):
        total.index_add_(0, own, block)
    return total / torch.bincount(owners).unsqueeze(1)


def build_index(
    values: np.ndarray,
    owners: np.ndarray,
    parts: int,
    fine_parts: int,
    sample: int = 131072,
    rounds: int = 30,
    seed: int = 1,
    device: str = "cuda",
) -> Index:
    own = torch.from_numpy(owners.astype(np.int64)).to(device)
    means = work_means(values, own)
    picked = np.random.default_rng(seed).choice(len(values), min(sample, len(values)), replace=False)
    picked.sort()
    chosen = torch.from_numpy(np.array(values[picked], dtype=np.float32)).to(device)
    chosen_owners = own[torch.from_numpy(picked).to(device)]
    rough = learn_codebooks(chosen - means[chosen_owners], parts, rounds, seed)
    rotated = means @ rough.rotation
    scales = rotated.abs().amax(1).clamp(min=1e-8) / 127
    small = torch.round(rotated / scales.unsqueeze(1)).to(torch.int8)
    close = small * scales.unsqueeze(1)
    order = torch.arange(parts, device=device).unsqueeze(1)

    def encoded(block: torch.Tensor, owner: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        rest = block @ rough.rotation - close[owner]
        codes = rough.assign(rough.split(rest))
        return codes, rest - rough.centroids[order, codes].transpose(0, 1).reshape(rest.shape)

    fine = learn_centroids(encoded(chosen, chosen_owners)[1], fine_parts, rounds, seed)
    levels = [Level(np.empty((len(values), size), dtype=np.uint8), None) for size in (parts, fine_parts)]
    for begin, block, owner in blocks(values, own):
        codes, rest = encoded(block, owner)
        levels[0].codes[begin : begin + len(block)] = codes.T.cpu().numpy()
        levels[1].codes[begin : begin + len(block)] = fine.assign(fine.split(rest)).T.cpu().numpy()
    levels[0].centroids = rough.centroids.cpu().numpy()
    levels[1].centroids = fine.centroids.cpu().numpy()
    return Index(*levels, small.cpu().numpy(), scales.cpu().numpy(), rough.rotation)


class Exported(torch.nn.Module):
    def __init__(self, encoder: Encoder, rotation: torch.Tensor) -> None:
        super().__init__()
        self.body = encoder.body
        table = self.body.get_input_embeddings().weight.detach()
        scale = table.abs().amax(1, keepdim=True).clamp(min=1e-8) / 127
        self.register_buffer("table", torch.round(table / scale).to(torch.int8))
        self.register_buffer("scale", scale)
        self.register_buffer("rotation", rotation.to(table))

    def forward(self, ids: torch.Tensor) -> torch.Tensor:
        embedded = self.table[ids].to(torch.float32) * self.scale[ids]
        hidden = self.body(inputs_embeds=embedded).last_hidden_state[:, 0]
        return torch.nn.functional.normalize(hidden, dim=-1) @ self.rotation


def strip_notes(path: Path) -> None:
    import onnx

    model = onnx.load(path)
    graph = model.graph
    values = (*graph.input, *graph.output, *graph.value_info)
    for item in (model, graph, *graph.node, *graph.initializer, *values):
        item.ClearField("metadata_props")
        item.ClearField("doc_string")
    onnx.save(model, path)


def export_model(encoder: Encoder, rotation: torch.Tensor, target: Path) -> None:
    from onnxruntime.quantization import QuantType, quantize_dynamic

    module = Exported(encoder.cpu(), rotation.cpu()).eval()
    whole = target.with_suffix(".full.onnx")
    ids = torch.randint(4, 1000, (1, 12))
    length = torch.export.Dim("length", min=2, max=512)
    torch.onnx.export(
        module,
        (ids,),
        whole,
        input_names=["ids"],
        output_names=["vector"],
        dynamic_shapes={"ids": {1: length}},
        opset_version=20,
        external_data=False,
        dynamo=True,
    )
    quantize_dynamic(
        whole, target, op_types_to_quantize=["MatMul"], per_channel=True, weight_type=QuantType.QInt8
    )
    whole.unlink()
    strip_notes(target)
