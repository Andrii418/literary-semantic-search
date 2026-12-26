import numpy as np
import pytest

torch = pytest.importorskip("torch")
pytest.importorskip("transformers")

from tokenizers import Tokenizer
from tokenizers.models import Unigram
from transformers import BertConfig, BertModel

from quilldex.compress import Exported, build_index, strip_notes
from quilldex.encoder import PASSAGE, QUERY, Encoder
from quilldex.training import blended, contrast, packed


@pytest.fixture
def encoder() -> Encoder:
    torch.manual_seed(1)
    config = BertConfig(
        vocab_size=8,
        hidden_size=16,
        num_hidden_layers=2,
        num_attention_heads=2,
        intermediate_size=32,
        max_position_embeddings=200,
        pad_token_id=1,
    )
    pieces = [("<s>", 0.0), ("<pad>", 0.0), ("</s>", 0.0), ("<unk>", 0.0), ("dom", -1.0), ("las", -1.0)]
    pieces += [("query:", -1.0), ("passage:", -1.0)]
    tokenizer = Tokenizer(Unigram(pieces, unk_id=3, byte_fallback=False))
    return Encoder(BertModel(config, add_pooling_layer=False), tokenizer)


def test_queries_and_passages_get_different_prefixes(encoder):
    assert encoder.rows(["dom"], QUERY) == [[0, 6, 4, 2]]
    assert encoder.rows(["dom"], PASSAGE) == [[0, 7, 4, 2]]


def test_vectors_do_not_depend_on_the_batch(encoder):
    alone = encoder.encode(["dom"], QUERY)
    together = encoder.encode(["dom", "domlasdomlas", "las"], QUERY)
    assert np.allclose(alone[0], together[0], atol=1e-5)
    assert np.allclose(np.linalg.norm(together, axis=1), 1, atol=1e-5)


def test_groups_cover_every_row_once_and_respect_the_budget():
    rows = [[0] * size for size in (5, 40, 12, 7, 30, 3)]
    groups = list(packed(rows, 60))
    assert sorted(number for group in groups for number in group) == list(range(6))
    assert all(len(group) * max(len(rows[number]) for number in group) <= 60 for group in groups)


def test_loss_rewards_right_pairs_and_ignores_blocked_ones():
    vectors = torch.eye(3)
    free = torch.zeros(3, 3, dtype=torch.bool)
    assert contrast(vectors, vectors, free) < 0.01
    assert contrast(vectors, vectors.roll(1, 0), free) > 10
    same = torch.tensor([[1.0, 0.0], [1.0, 0.0]])
    blocked = torch.tensor([[False, True], [True, False]])
    assert contrast(same, same, blocked) < 0.01


def test_blending_moves_part_of_the_way():
    start, end = {"a": torch.zeros(2)}, {"a": torch.ones(2)}
    assert blended(start, end, 0.25)["a"].tolist() == [0.25, 0.25]


def test_compressed_vectors_stay_recognisable():
    generator = torch.Generator().manual_seed(3)
    books = torch.randn(5, 16, generator=generator)
    centres = torch.randn(20, 16, generator=generator)
    owners = torch.randint(5, (3000,), generator=generator).sort().values
    vectors = books[owners] + 0.6 * centres[torch.randint(20, (3000,), generator=generator)]
    vectors = vectors + 0.05 * torch.randn(3000, 16, generator=generator)
    vectors = torch.nn.functional.normalize(vectors, dim=-1)
    index = build_index(vectors.numpy(), owners.numpy(), 4, 8, rounds=8, device="cpu")
    assert torch.allclose(index.rotation.T @ index.rotation, torch.eye(16), atol=1e-4)
    assert index.rough.codes.shape == (3000, 4)
    assert index.fine.codes.shape == (3000, 8)
    assert index.means.shape == (5, 16)
    rotated = (vectors @ index.rotation).numpy()
    means = (index.means * index.scales[:, None])[owners.numpy()]
    missing = [
        np.linalg.norm(rotated - close, axis=1).mean()
        for close in (means, means + index.rough.restored(), index.restored(owners.numpy()))
    ]
    assert missing[0] > 2 * missing[1] > 4 * missing[2]


def test_exported_model_gives_rotated_vectors(encoder):
    rotation = torch.linalg.qr(torch.randn(16, 16))[0]
    exported = Exported(encoder, rotation).eval()
    ids = encoder.rows(["domlas"], QUERY)
    with torch.no_grad():
        vector = exported(torch.tensor(ids))
    expected = torch.from_numpy(encoder.encode(["domlas"], QUERY)) @ rotation
    assert torch.allclose(vector, expected, atol=0.02)


def test_saved_model_does_not_mention_the_computer_it_was_made_on(tmp_path):
    onnx = pytest.importorskip("onnx")
    node = onnx.helper.make_node("Identity", ["ids"], ["vector"], doc_string="/home/author/model.py")
    node.metadata_props.add(key="stack_trace", value="/home/author/model.py")
    values = [
        onnx.helper.make_tensor_value_info(name, onnx.TensorProto.FLOAT, [1]) for name in ("ids", "vector")
    ]
    path = tmp_path / "model.onnx"
    onnx.save(onnx.helper.make_model(onnx.helper.make_graph([node], "graph", values[:1], values[1:])), path)
    assert b"author" in path.read_bytes()
    strip_notes(path)
    assert b"author" not in path.read_bytes()
    onnx.checker.check_model(path)
