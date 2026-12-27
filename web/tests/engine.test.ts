import { describe, expect, it } from "vitest";
import { Engine } from "../src/engine/engine";
import { Library } from "../src/engine/library";
import { Tokenizer } from "../src/engine/tokenizer";
import { VectorIndex } from "../src/engine/vectors";
import { shardOf, stem, words } from "../src/engine/words";
import { catalogue, library, manifest, packed, places, TEXTS } from "./sample";
import { toEntry } from "../src/entries";

const codes = Uint8Array.of(0, 1, 2, 0, 1, 2);
const centroids = new Float32Array(2 * 256 * 4);
[
  [1, 0],
  [0, 1],
  [-1, 0],
].forEach((point, code) => {
  centroids.set(point, code * 2);
  centroids.set([point[0] / 2, point[1] / 2], (256 + code) * 2);
});
centroids.set([-3, 0], (2 * 256 + 1) * 2);
const themes = Int8Array.of(127, 0, 0, 0, 0, 127, 0, 0, -127, 0, 0, 0);

const vectors: Record<string, number[]> = { woda: [1, 0, 0, 0], dom: [0, 1, 0, 0], radość: [-1, 0, 0, 0] };
const names = Object.keys(vectors);
const tokenizer = new Tokenizer({
  pieces: ["<s>", "<pad>", "</s>", "<unk>", "\u2581query", ":", ...names.map((name) => `\u2581${name}`)],
  scores: [0, 0, 0, 0, -1, -1, ...names.map(() => -2)],
});

const encode = async (ids: number[]) => {
  const known = ids.find((id) => id >= 6);
  return Float32Array.from(known === undefined ? [0.6, 0.6, 0, 0] : vectors[names[known - 6]]);
};

function wordFile(number: number, texts: string[]): ArrayBuffer {
  const terms = new Map<string, number[]>();
  texts.forEach((text, passage) => {
    for (const term of new Set(words(text).map(stem))) {
      if (shardOf(term, manifest.shards) === number) terms.set(term, [...(terms.get(term) ?? []), passage]);
    }
  });
  const head = [terms.size, 0];
  const body: number[] = [];
  for (const [term, passages] of terms) {
    const name = new TextEncoder().encode(term);
    head.push(name.length, ...name, passages.length, 0, 0, 0, passages.length, 0, 0, 0);
    passages.forEach((passage, place) => body.push(passage - (place ? passages[place - 1] : 0)));
  }
  return Uint8Array.from([...head, ...body]).buffer;
}

const build = (details: number[][], books = library, texts = TEXTS) =>
  new Engine(
    manifest,
    books,
    tokenizer,
    new VectorIndex(codes, centroids.buffer, new ArrayBuffer(books.works.length * 8), books.first, 2, 4),
    themes,
    encode,
    async (number) => wordFile(number, texts),
    async (passages) => new Map(passages.map((passage) => [passage, Uint8Array.from(details[passage])])),
  );
const engine = build([
  [0, 0],
  [0, 0],
  [0, 0],
]);

describe("Engine", () => {
  it("returns the nearest passages with their place in the book", async () => {
    const { found, searched } = await engine.search("woda", {}, 2);
    expect(found.map((item) => item.passage)).toEqual([0, 2]);
    expect(searched).toBe(3);
    expect(toEntry(found[0], catalogue)).toMatchObject({
      author: "Maria Kowalska",
      title: "Rzeka",
      text: TEXTS[0],
      themes: [
        { id: 0, pl: "Rzeka", en: "River" },
        { id: 1, pl: "Samotność", en: "Loneliness" },
      ],
    });
  });

  it("puts the best passages in order again with their finer records", async () => {
    const finer = build([
      [1, 0],
      [0, 0],
      [0, 0],
    ]);
    const order = await finer.order([{ vector: Float32Array.of(1, 0, 0, 0), handicap: 0 }], {}, 3);
    expect(order).toEqual([
      { passage: 1, score: 0 },
      { passage: 2, score: -1 },
      { passage: 0, score: -2 },
    ]);
  });

  it("respects filters", async () => {
    const { found, searched } = await engine.search("woda", { school: true }, 3);
    expect(found.map((item) => item.passage)).toEqual([2]);
    expect(searched).toBe(1);
  });

  it("finds similar passages in other books", async () => {
    const { found } = await engine.similar(0, {}, 3);
    expect(found.map((item) => item.passage)).toEqual([2]);
  });

  it("finds similar passages in the same book when it was chosen", async () => {
    const { found } = await engine.similar(0, { work: 0 }, 3);
    expect(found.map((item) => item.passage)).toEqual([1]);
  });

  it("names the motifs of a paragraph and picks one quote from each work", async () => {
    const { themes: named, found } = await engine.essay("woda", {}, 5);
    expect(named).toEqual([0]);
    expect(found.map((item) => item.passage)).toEqual([0, 2]);
  });

  it("moves passages with the wanted motifs up", async () => {
    const asked = [{ vector: Float32Array.of(0, 0, 0, 0), handicap: 0 }];
    const order = await engine.order(asked, {}, 3, { near: Float32Array.of(0, 0, 1) });
    expect(order[0]).toEqual({ passage: 2, score: 0.2 });
  });

  it("recognises a real quote", async () => {
    const result = await engine.check("„stał nad brzegiem i długo patrzył na ciemną wodę”");
    expect(result.verdict).toBe("exact");
    expect(result.source).toMatchObject({ passage: 0, text: TEXTS[0] });
  });

  it("recognises a quote that runs over two passages", async () => {
    const result = await engine.check("patrzył na ciemną wodę. Nikt go nie wołał, więc wrócił");
    expect(result.verdict).toBe("exact");
    expect(result.source).toMatchObject({ passage: 0, text: `${TEXTS[0]}\n${TEXTS[1]}` });
  });

  it("names the oldest book with the quote and not the ones that repeat it", async () => {
    const texts = [TEXTS[0], `Powtarzał cicho: „${TEXTS[0]}”`, TEXTS[0]];
    const works = ["Współczesność", "Romantyzm", "Romantyzm"].map((epoch) => ({ ...catalogue.works[1], epoch }));
    const books = new Library(manifest, { ...catalogue, works }, places(), async (number) =>
      packed(number === 0 ? texts.slice(0, 2).join("\u001e") : texts[2]),
    );
    const result = await build([[0, 0], [0, 0], [0, 0]], books, texts).check(TEXTS[0]);
    expect(result.verdict).toBe("exact");
    expect(result.source).toMatchObject({ passage: 2 });
  });

  it("shows what was changed in a quote", async () => {
    const result = await engine.check("Stał nad brzegiem i długo patrzył na jasną wodę");
    expect(result.verdict).toBe("close");
    expect(result.book.filter((word) => word.state !== "same" && word.state !== "outside")).toHaveLength(1);
  });

  it("notices that only a part of a quote is real", async () => {
    const result = await engine.check("Stał nad brzegiem i długo milczał, bo nikt nigdy mu nie uwierzył");
    expect(result.verdict).toBe("partial");
    expect(result.chain).toBe(5);
    expect(result.source).toMatchObject({ passage: 0 });
  });

  it("says that a quote is not in the books and shows the nearest passages", async () => {
    const result = await engine.check("Kto rano wstaje, temu Pan Bóg daje");
    expect(result.verdict).toBe("missing");
    expect(result.source).toBeNull();
    expect(result.nearest.length).toBeGreaterThan(0);
  });

  it("shows the text around a passage", async () => {
    expect(await engine.context(1)).toEqual({ before: [TEXTS[0]], after: [] });
  });
});
