<div align="center">

<img src="web/public/icon.svg" width="72" alt="">

# Quilldex

**Finds real quotes in Polish literature by what they mean, not by the words they use.**

[![tests](https://github.com/Andrii418/literary-semantic-search/actions/workflows/tests.yml/badge.svg)](https://github.com/Andrii418/literary-semantic-search/actions/workflows/tests.yml)
![Python 3.13](https://img.shields.io/badge/python-3.13-3776AB?logo=python&logoColor=white)
![PyTorch](https://img.shields.io/badge/PyTorch-EE4C2C?logo=pytorch&logoColor=white)
![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime-005CED?logo=onnx&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

</div>

Describe a thought in your own words and Quilldex shows passages of Polish books that say it. It
searches 493,057 passages from 5,965 works by 293 authors. Meanings are compared by a small language
model, trained further for this project on notes made by the editors of
[Wolne Lektury](https://wolnelektury.pl/). The model and the compressed index take 69 MB and work inside
the browser, so there is no server and nothing that you type leaves your device.

For example, "ktoś udaje, że nie jest zazdrosny" (someone pretends not to be jealous) finds this passage
and highlights the sentence that fits best:

> „No, przecież nie zabronię jej — myślał — siadać, przy kim zechce. **I nie zniżę się do zazdrości, która
> bądź jak bądź jest podłym uczuciem, a najczęściej gruntuje się na pozorach...** Zresztą, gdyby chcieli
> wymieniać ze Starskim tkliwe spojrzenia, nie robiliby tego tak jawnie. Szaleniec jestem...”
>
> Bolesław Prus, *Lalka*, tom drugi

## Features

- **Search by meaning.** The description and the passage do not have to share a single word.
- **Quote check.** Paste a quote from the internet or from a chatbot. Quilldex says whether the books
  contain it word for word, contain it in a different form, contain only a part of it, or do not contain
  it, and marks every changed word.
- **Quotes for an essay.** Paste a paragraph. Quilldex names its motifs and picks quotes that fit, each
  from a different work.
- **Real quotes only.** Every result is a passage copied from a book, never generated text.
- **A source for every result.** Author, title, chapter, licence and a link to the whole book. One click
  copies the quote with its citation, another shows the text around it.
- **Filters.** School readings, author, work, literary period and one of 650 motifs.
- **Similar passages.** Any result can start a new search in other books.
- **Polish and English.** The interface works on desktop and mobile, in light and dark, and with a
  keyboard alone.

## Run it

The repository contains the finished model and index, so the website needs only
[Node.js](https://nodejs.org/) 22.12 or newer:

```
cd web
npm ci
npm run dev
```

Then open http://localhost:5173.

## How good is the search

Every test searches the whole library. The 166 descriptions (134 Polish, 32 English) and the motifs come
from authors whose books were left out of the training. The 300 quotes are drawn from the whole library.
Each of them has one word missing, and most have two letters swapped. "In the browser" means the model and
the vectors after compression.

| Test | Starting model | After training | In the browser |
|---|---|---|---|
| Polish description of one passage: found in the first ten | 9.7% | 11.2% | 11.9% |
| Polish description of one passage: found in the first fifty | 15.7% | 20.1% | 17.9% |
| English description of one passage: found in the first ten | 34.4% | 37.5% | 40.6% |
| Name of a motif: share of the first ten results that an editor marked with it | 8.8% | 11.7% | not measured |
| Damaged quote: the right passage is first, by meaning alone | 62.7% | 69.3% | not measured |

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

**Quote check.** All of 200 damaged quotes from the library were recognised in the right place, and 197 of
200 quotes from books outside the library were refused.

**Motifs.** For passages by authors left out of the training, at least one of the five suggested motifs
agrees with the editors in 49% of cases. Always naming the five most frequent motifs gives 22%.

**Quotes for an essay.** Five quotes for each of ten paragraphs were rated in the same blind way. With the
recognised motifs 24 of 50 fit and every paragraph gets at least one that fits. Without them it is 18 of
50, and two paragraphs are left with none. The weight of the motifs was chosen on the same ten paragraphs.

Questions, ratings and results are in the [benchmark](benchmark) folder.

## How it works

```mermaid
flowchart LR
  A[Books in XML] --> B[Passages, motifs,<br>footnotes, summaries]
  B --> C[Training<br>PyTorch]
  C --> D[Vectors of<br>all passages]
  D --> E[Compressed index]
  C --> F[8-bit model<br>ONNX]
  B --> G[Texts and<br>word index]
  E --> H[Browser]
  F --> H
  G --> H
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
4. **Compression.** The model is stored in 8-bit numbers, 37 MB instead of 141 MB. A vector of 384 numbers
   is split into the average of its book and the difference from it. The difference is rotated and written
   in 48 bytes with optimised product quantization, which makes 27 MB for all passages instead of 379 MB.
   Another 96 bytes per passage are downloaded only for the 60 best candidates, to put them in a better
   order.
5. **Search.** The browser runs the model in a Web Worker with ONNX Runtime Web, compares the question
   with every passage and downloads only the texts that it shows. A search takes about 0.15 s on a laptop.
   After the first visit the model and the index stay in the browser.
6. **Quote check.** Candidates come from an index of word stems and from the vectors. Each of them is
   aligned with the quote word by word, which shows what was changed, added or left out.
7. **Motifs.** Every motif has its own vector, made from its name and from the passages that editors
   marked with it. The closest ones are suggested for a paragraph, and passages marked with them move up
   in the results.

## Build everything from scratch

Python 3.12 or newer and an NVIDIA card with 4 GB of memory are needed. The build takes about an hour on a
laptop, not counting the download, and about 3.5 GB of disk space.

```
python -m venv .venv
.venv\Scripts\activate
pip install torch --index-url https://download.pytorch.org/whl/cu130
pip install -e ".[model]"
```

```
python -m quilldex download
python -m quilldex corpus
python -m quilldex trim
python -m quilldex encode trimmed base --everything
python -m quilldex label trimmed base
python -m quilldex train trimmed base trained
python -m quilldex blend trimmed trained 0.6 final
python -m quilldex encode final final
python -m quilldex website final final
```

The last command writes the files in `web/public/data`. Two of them, the ready examples and the measured
results shown on the website, are made by the search engine itself:

```
cd web
npm run examples
npm run measure
```

The search also works in the terminal, with the full vectors:

```
python -m quilldex search "strach przed śmiercią"
python -m quilldex search "tęsknota za krajem dzieciństwa" --author Mickiewicz --count 3
python -m quilldex search "wyrzuty sumienia" --school
```

Their quality is measured with:

```
python -m quilldex measure final final
```

## Tests

```
pip install -e ".[dev]"
pytest
```

```
cd web
npm test
```

## Project layout

```
quilldex/     reading books, training, compression, building the files for the website
web/          the website and the search engine that runs in the browser
benchmark/    test questions, ratings and measured results
tests/        tests of the Python part
licences/     terms of the texts, the model and the index
```

## Limits

- The search is good at thoughts, feelings and motifs. It rarely finds one particular scene from a plot.
- Training helped with quotes and motifs. The gain on descriptions is small, and with 134 questions a
  difference of two points is within chance. The same holds for the changes caused by compression.
- The descriptions were written, from randomly drawn passages, and the results were rated by an AI
  assistant, not by readers.
- The library contains only works in the public domain or under a free licence, so many books from the
  20th century are missing. A refused quote may still come from a real book.
- The first search downloads 69 MB. The website needs a browser from the second half of 2023 or newer.

## Data and licences

The code is available under the [MIT licence](LICENSE). Texts, motifs, the model and the index have
[their own terms](licences/README.md). Works are based on books from
[Wolne Lektury](https://wolnelektury.pl/), where each of them is in the public domain, under the
[Free Art License 1.3](https://artlibre.org/licence/lal/en/) or under
[CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). Every passage on the website shows its author,
title, licence and a link to the source. The starting model is published under the
[Apache 2.0 licence](licences/Apache-2.0.txt).
