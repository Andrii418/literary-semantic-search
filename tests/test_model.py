import numpy as np
import pytest

torch = pytest.importorskip("torch")
pytest.importorskip("transformers")

from tokenizers import Tokenizer
from tokenizers.models import Unigram
from transformers import BertConfig, BertModel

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
