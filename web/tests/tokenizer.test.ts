import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Tokenizer } from "../src/engine/tokenizer";

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf-8"));
const tokenizer = new Tokenizer(read("../public/data/vocabulary.json"));
const samples: { text: string; ids: number[] }[] = read("./tokens.json");

describe("Tokenizer", () => {
  it("cuts text exactly like the tokenizer used in training", () => {
    const wrong = samples.filter(({ text, ids }) => tokenizer.encode(text).join() !== ids.join());
    expect(wrong.map(({ text }) => text)).toEqual([]);
  });

  it("builds a prompt with a prefix, an end mark and a limit", () => {
    const long = tokenizer.prompt("query: ", "słowo ".repeat(400), 160);
    expect(long).toHaveLength(160);
    expect(long[0]).toBe(0);
    expect(long.at(-1)).toBe(2);
  });
});
