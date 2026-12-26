import { Engine, type Encode } from "./engine";
import { pack, rows, type Read } from "./files";
import { Library } from "./library";
import { Tokenizer } from "./tokenizer";
import type { Catalogue, FileName, Manifest } from "./types";
import { VectorIndex } from "./vectors";

export function assemble(
  manifest: Manifest,
  files: Record<FileName, ArrayBuffer>,
  run: Encode,
  read: Read,
): Engine {
  const decoder = new TextDecoder();
  const catalogue: Catalogue = JSON.parse(decoder.decode(files.catalogue));
  const library = new Library(manifest, catalogue, files.places, pack("texts", files.texts, read));
  const index = new VectorIndex(
    new Uint8Array(files.codes),
    files.centroids,
    files.means,
    library.first,
    manifest.parts,
    manifest.dimensions,
  );
  return new Engine(
    manifest,
    library,
    new Tokenizer(JSON.parse(decoder.decode(files.vocabulary))),
    index,
    new Int8Array(files.themes),
    run,
    pack("words", files.words, read),
    rows("details.bin", manifest.details, read),
  );
}
