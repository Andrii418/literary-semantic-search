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

### [Open the website](https://quilldex.vercel.app)

</div>

Describe a thought in your own words and Quilldex shows passages of Polish books that say it. It
searches 493,057 passages from 5,965 works by 293 authors. Meanings are compared by a small language
model, trained further for this project on notes made by the editors of
[Wolne Lektury](https://wolnelektury.pl/). The model and the compressed index take 69 MB and work inside
the browser, so there is no backend and nothing that you type leaves your device.

![Passages found for "loneliness in a crowd" with the closest sentence highlighted](docs/search.png)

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
- **A source for every result.** Author with a portrait or initials, title, chapter, licence and a link to
  the whole book. One click copies the quote with its citation, another shows the text around it.
- **Pictures of quotes.** Any result can become an image with the author's portrait and the source. There
  are three shapes and three colours, and the file is made on your device, ready to save, copy or share.
- **Motifs and covers.** The home page starts a search from one of 12 drawn motifs or inside one of 14
  books on a shelf.
- **Filters.** School readings, author, work, literary period and one of 650 motifs.
- **Similar passages.** Any result can start a new search in other books.
- **Polish and English.** The interface works on desktop and mobile, in light and dark, and with a
  keyboard alone.

<p align="center">
  <img src="docs/cards.png" alt="Three pictures made from quotes, with portraits of their authors">
</p>

<p align="center">
  <img src="docs/check.png" width="49%" alt="A popular version of a quote compared word by word with the original">
  <img src="docs/essay.png" width="49%" alt="Motifs and quotes picked for a paragraph of an essay">
</p>

<p align="center">
  <img src="docs/phones.png" alt="Home page, results and the shelf with books on a phone">
</p>

## Run it on your computer

The repository contains the finished model and index, so the website needs only
[Node.js](https://nodejs.org/) 22.12 or newer:

```
cd web
npm ci
npm run dev
```

Then open http://localhost:5173.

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
3. **Blending.** The final weights mix the starting model with the trained one. The proportion, two parts
   to three, was chosen on a separate set of questions.
4. **Compression.** The model is stored in 8-bit numbers, 37 MB instead of 141 MB. A vector of 384 numbers
   is split into the average of its book and the difference from it. The difference is rotated and written
   in 48 bytes with optimised product quantization, which makes 27 MB for all passages instead of 379 MB.
   Another 96 bytes per passage are downloaded only for the 60 best candidates, to put them in a better
   order.
5. **Search.** The browser runs the model in a Web Worker with ONNX Runtime Web, compares the question
   with every passage and downloads only the texts that it shows. On a laptop a search takes about a quarter
   of a second, including the download of these texts. After the first visit the model and the index stay in
   the browser.
6. **Quote check.** Candidates come from an index of word stems and from the vectors. Each of them is
   aligned with the quote word by word, which shows what was changed, added or left out. When several books
   contain the same words, the oldest one is named as the source, not the ones that repeat it.
7. **Motifs.** Every motif has its own vector, made from its name and from the passages that editors
   marked with it. The closest ones are suggested for a paragraph, and passages marked with them move up
   in the results.
8. **Pictures.** Portraits of authors are cropped, evened out in brightness and mapped to the colours of the
   website, about 4 KB each. A picture of a quote is drawn on a canvas, which looks for the largest text
   that fits. Covers, motifs and the bookshelf are drawn in SVG inside the code.
9. **Publishing.** The website is a set of static files. Every push to `main` is tested, built and published
   by Vercel.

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

The last command writes the files in `web/public/data`. The ready examples shown on the website are made by
the search engine itself:

```
cd web
npm run examples
```

Portraits of authors are downloaded from Wikimedia Commons, which asks programs for contact details:

```
pip install -e ".[pictures]"
python -m quilldex portraits --contact you@example.com
```

The search also works in the terminal, with the full vectors:

```
python -m quilldex search "strach przed śmiercią"
python -m quilldex search "tęsknota za krajem dzieciństwa" --author Mickiewicz --count 3
python -m quilldex search "wyrzuty sumienia" --school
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
benchmark/    questions and quotes for testing the search
tests/        tests of the Python part
licences/     terms of the texts, the model, the index and the portraits
docs/         screenshots
```

## Good to know

- The library contains only works in the public domain or under a free licence, so many books from the
  20th century are missing. A quote that is not here may still come from a real book.
- The first search downloads 69 MB. After that the files stay in the browser.
- The website needs a browser from the second half of 2023 or newer.

## Data and licences

The code and the drawings are available under the [MIT licence](LICENSE). Texts, motifs, the model, the index
and the portraits have [their own terms](licences/README.md). Works are based on books from
[Wolne Lektury](https://wolnelektury.pl/), where each of them is in the public domain, under the
[Free Art License 1.3](https://artlibre.org/licence/lal/en/) or under
[CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). Every passage on the website shows its author,
title, licence and a link to the source. The starting model is published under the
[Apache 2.0 licence](licences/Apache-2.0.txt). Portraits of authors are in the public domain and come from
[Wikimedia Commons](https://commons.wikimedia.org/), and [the list](licences/portraits.md) names the source
of each one.
