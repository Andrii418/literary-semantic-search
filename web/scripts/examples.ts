import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { toEntry } from "../src/entries";
import type { Example } from "../src/engine/types";
import { DATA, local } from "./local";

const { engine, catalogue } = await local();
const asked: { pl: string; en: string }[] = JSON.parse(await readFile("scripts/examples.json", "utf-8"));
const examples: Example[] = [];

for (const { pl, en } of asked) {
  const vector = await engine.encode(pl);
  const entries = [];
  for (const found of (await engine.search(pl, {}, 4)).found) {
    entries.push({ ...toEntry(found, catalogue), mark: await engine.bestSentence(vector, found.text) });
  }
  examples.push({ pl, en, entries });
  console.log(`\n# ${pl}`);
  for (const entry of entries) console.log(`  ${entry.author}, ${entry.title}: ${entry.text.slice(0, 160).replace(/\n/g, " / ")}`);
}

await writeFile(resolve(DATA, "examples.json"), JSON.stringify(examples), "utf-8");
