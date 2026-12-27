# Licences

The MIT licence in the main folder covers the code, including the drawings of books, covers and motifs. The
files in `web/public/data` and `web/src/portraits` come from other people's work and keep their own terms.

| Files | Source | Terms |
|---|---|---|
| `texts-*.bin`, `texts-table.bin`, `words-*.bin`, `words-table.bin`, `places.bin`, `catalogue.json`, `examples.json` | Books, motifs and chapter titles from [Wolne Lektury](https://wolnelektury.pl/) | Each work is in the public domain or under the [Free Art License 1.3](https://artlibre.org/licence/lal/en/) or [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/). The licence is stored with every work in `catalogue.json`. Motifs and other editors' notes: Free Art License 1.3 or [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `model.onnx`, `vocabulary.json`, `codes.bin`, `details.bin`, `centroids.bin`, `means.bin`, `themes.bin` | [sdadas/mmlw-retrieval-e5-small](https://huggingface.co/sdadas/mmlw-retrieval-e5-small), shortened, trained further and compressed | The base model is under [Apache 2.0](Apache-2.0.txt). The changed version is shared under the Free Art License 1.3 or CC BY-SA 4.0, like the texts it was trained on |
| Pictures in `web/src/portraits` | Photographs, paintings and prints from [Wikimedia Commons](https://commons.wikimedia.org/), cropped and recoloured | Public domain. [The list](portraits.md) names the source of each one |

`benchmark` contains short fragments of the same books under the same terms.

Works shown on the website are based on books from Wolne Lektury. Every passage links to its source.
