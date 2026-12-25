<div align="center">

# Quilldex

**Finds passages of Polish literature by what they mean, not by the words they use.**

[![tests](https://github.com/Andrii418/literary-semantic-search/actions/workflows/tests.yml/badge.svg)](https://github.com/Andrii418/literary-semantic-search/actions/workflows/tests.yml)
![Python 3.13](https://img.shields.io/badge/python-3.13-3776AB?logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-EE4C2C?logo=pytorch&logoColor=white)
![Transformers](https://img.shields.io/badge/Transformers-FFD21E?logo=huggingface&logoColor=black)
![NumPy](https://img.shields.io/badge/NumPy-013243?logo=numpy&logoColor=white)

</div>

Describe a thought in your own words and Quilldex shows passages of Polish books that say it. It
searches 493,057 passages from 5,965 works by 293 authors. Meanings are compared by a small language
model, trained further for this project on notes made by the editors of
[Wolne Lektury](https://wolnelektury.pl/). Everything runs on one computer, without paid services.

```
python -m quilldex search "tęsknota za krajem dzieciństwa" --author Mickiewicz --count 1
```

```
1. Adam Mickiewicz, Pan Tadeusz, czyli ostatni zajazd na Litwie, Księga dwunasta · Epilog
Dziś dla nas, w świecie nieproszonych gości,
W całej przeszłości i w całej przyszłości,
Jedna już tylko dziś kraina taka,
W której jest trochę szczęścia dla Polaka:
Kraj lat dziecinnych! On zawsze zostanie
Święty i czysty jak pierwsze kochanie,
Niezaburzony błędów przypomnieniem,
Niepodkopany nadziei złudzeniem,
Ani zmieniony wypadków strumieniem.
https://wolnelektury.pl/katalog/lektura/pan-tadeusz/
```

## Features

- **Search by meaning.** The description and the passage do not have to share a single word.
- **Real quotes only.** Every result is a passage copied from a book, never generated text.
- **A source for every result.** Author, title, chapter and a link to the whole book.
- **Filters.** Author and school readings.
- **Varied results.** At most two passages from one work, and never two that stand next to each other.
- **Questions in Polish and English.**

## How good is the search

Every test searches the whole library. The 166 descriptions (134 Polish, 32 English) and the motifs come
from authors whose books were left out of the training. The 300 quotes are drawn from the whole library.
Each of them has one word missing, and most have two letters swapped.

| Test | Starting model | After training |
|---|---|---|
| Damaged quote: the right passage is first | 62.7% | 69.3% |
| Damaged quote: the right passage is in the first ten | 74.3% | 81.3% |
| Polish description of one passage: found in the first ten | 9.7% | 11.2% |
| Polish description of one passage: found in the first fifty | 15.7% | 20.1% |
| English description of one passage: found in the first ten | 34.4% | 37.5% |
| Name of a motif: share of the first ten results that an editor marked with it | 8.8% | 11.7% |

The tests with descriptions are strict. Out of 493,057 passages only the one that the description was
written for counts, even when others fit as well. Keyword search finds none of the Polish ones in the first
ten and 2.2% in the first fifty.

The first five results were also rated without knowing which model had found them:

| Question | | Starting model | After training |
|---|---|---|---|
| 12 everyday thoughts, such as "strach przed śmiercią" | results that fit | 42% | 42% |
| | results that fit at least partly | 70% | 77% |
| | questions with a fitting result | 10 of 12 | 10 of 12 |
| 20 descriptions of one particular scene | results that fit | 5% | 5% |
| | results that fit at least partly | 17% | 24% |
| | questions with a fitting result | 3 of 20 | 3 of 20 |

Questions, ratings and results are in the [benchmark](benchmark) folder.

## How it works

```mermaid
flowchart LR
  A[Books in XML] --> B[Passages, motifs,<br>footnotes, summaries]
  B --> C[Training<br>PyTorch]
  C --> D[Model]
  B --> E
  D --> E[Vectors of<br>all passages]
  Q[Question] --> D
  E --> F[Closest passages<br>with their sources]
  D --> F
```

1. **Books.** The pipeline reads the XML files of Wolne Lektury, keeps works that are in the public
   domain or under a free licence, and cuts them into passages of up to about 420 characters that
   respect sentences, verses, speakers and chapters.
2. **Training.** The starting point is
   [mmlw-retrieval-e5-small](https://huggingface.co/sdadas/mmlw-retrieval-e5-small), a Polish text
   encoder. Its vocabulary is cut from 250,037 to 36,000 word pieces and the network is trained further on
   material written by human editors:

   | What the model gets | What it should find |
   |---|---|
   | One to three motifs marked by an editor, in Polish or English | The passage with these motifs |
   | A plot sentence from an editor's summary | The passage that tells this event |
   | A footnote that explains an old word or a foreign phrase | The passage with that word |
   | A sentence taken out of a passage, with names and some words removed | The rest of the passage |
   | A descriptive chapter title | A passage from that chapter |

   Every step compares 256 questions with all passages of the batch. Gradients are cached and recomputed
   in small portions, which makes such batches fit on a laptop card with 4 GB of memory.
3. **Blending.** The final weights are a mix of the starting and the trained model. The share, 60% of the
   trained one, was chosen on a separate set of questions.
4. **Search.** The question becomes a vector of 384 numbers and is compared with the vectors of all
   passages.

## Run it

Python 3.12 or newer is needed. Training needs an NVIDIA card with 4 GB of memory, searching works
without one.

```
python -m venv .venv
.venv\Scripts\activate
pip install torch --index-url https://download.pytorch.org/whl/cu130
pip install -e ".[model]"
```

Build the library and the model. This takes about an hour on a laptop, not counting the download, and
about 3.5 GB of disk space:

```
python -m quilldex download
python -m quilldex corpus
python -m quilldex trim
python -m quilldex encode trimmed base --everything
python -m quilldex label trimmed base
python -m quilldex train trimmed base trained
python -m quilldex blend trimmed trained 0.6 final
python -m quilldex encode final final
```

Search:

```
python -m quilldex search "strach przed śmiercią"
python -m quilldex search "tęsknota za krajem dzieciństwa" --author Mickiewicz --count 3
python -m quilldex search "wyrzuty sumienia" --school
```

Repeat the measurements:

```
python -m quilldex measure final final
```

Run the tests:

```
pip install -e ".[dev]"
pytest
```

## Project layout

```
quilldex/     reading books, training, measuring and searching
benchmark/    test questions, ratings and measured results
tests/        automatic tests
```

## Limits

- The search is good at thoughts, feelings and motifs. It rarely finds one particular scene from a plot.
- Training helped with quotes and motifs. The gain on descriptions is small, and with 134 questions a
  difference of two points is within chance.
- The descriptions were written, from randomly drawn passages, and the results were rated by an AI
  assistant, not by readers.
- The library contains only works in the public domain or under a free licence, so many books from the
  20th century are missing.
- The model and the vectors are too large for this repository and are built on the user's computer.

## Data and licences

The code is available under the [MIT licence](LICENSE). Texts, motifs, footnotes and summaries come from
[Wolne Lektury](https://wolnelektury.pl/), where each work is in the public domain, under the
[Free Art License 1.3](https://artlibre.org/licence/lal/en/) or under
[CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). They are downloaded by the program and are not
part of this repository. The starting model is published under the
[Apache 2.0 licence](https://www.apache.org/licenses/LICENSE-2.0).
