import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Measures } from "../src/engine/types";
import { DATA, json, local } from "./local";

interface Description {
  query: string;
  language: string;
  book: string;
  opening: string;
}

interface Quote {
  quote: string;
  book: string | null;
  opening: string | null;
}

const { engine, manifest, catalogue } = await local();
const { library } = engine;
const share = (hits: boolean[]) => hits.filter(Boolean).length / hits.length;

async function placeOf(book: string, opening: string): Promise<number> {
  const work = catalogue.works.findIndex((entry) => entry.slug === book);
  for (let passage = library.first[work]; passage < library.first[work + 1]; passage++) {
    if ((await library.text(passage)).startsWith(opening)) return passage;
  }
  throw new Error(`${book}: ${opening}`);
}

const descriptions = await json<Description[]>("../benchmark/descriptions.json");
const ranks = new Map<string, number[]>();
const times: number[] = [];
for (const { query, language, book, opening } of descriptions) {
  const gold = await placeOf(book, opening);
  const start = performance.now();
  const order = await engine.order([{ vector: await engine.encode(query), handicap: 0 }], {}, 50);
  times.push(performance.now() - start);
  const rank = order.findIndex(({ passage }) => passage === gold);
  ranks.set(language, [...(ranks.get(language) ?? []), rank < 0 ? Infinity : rank]);
}
for (const [language, values] of ranks) {
  const line = [1, 10, 50].map((size) => `${size}: ${share(values.map((rank) => rank < size)).toFixed(3)}`);
  console.log(`descriptions ${language} (${values.length})  ${line.join("  ")}`);
}
console.log(`one search takes ${times.sort((a, b) => a - b)[times.length >> 1].toFixed(0)} ms`);

const quotes = await json<Quote[]>("../benchmark/quotes.json");
const found: boolean[] = [];
const refused: boolean[] = [];
for (const { quote, book, opening } of quotes) {
  const result = await engine.check(quote);
  if (book === null || opening === null) {
    refused.push(result.verdict === "missing");
    if (result.verdict !== "missing") console.log(`false match ${result.likeness.toFixed(2)}: ${quote}`);
  } else {
    const gold = await placeOf(book, opening);
    const near = result.source !== null && Math.abs(result.source.passage - gold) <= 1;
    found.push(near || result.source?.text === (await library.text(gold)));
  }
}
console.log(`changed quotes found ${share(found).toFixed(3)} of ${found.length}`);
console.log(`quotes from other books refused ${share(refused).toFixed(3)} of ${refused.length}`);

const measures: Measures = {
  passages: manifest.passages,
  works: manifest.works,
  authors: new Set(catalogue.works.flatMap((work) => work.authors)).size,
  bytes: Object.values(manifest.files).reduce((sum, file) => sum + file.bytes, 0),
  scenes: share(ranks.get("pl")!.map((rank) => rank < 10)),
  quotes: { found: share(found), count: found.length, refused: share(refused), strangers: refused.length },
};
await writeFile(resolve(DATA, "measures.json"), JSON.stringify(measures, null, 1), "utf-8");
console.log(measures);
