import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { covers } from "../src/components/covers";
import { motifs } from "../src/components/motifs";
import { bookOf } from "../src/engine/library";
import type { Catalogue } from "../src/engine/types";

const { works, themes }: Catalogue = JSON.parse(readFileSync("public/data/catalogue.json", "utf-8"));

describe("covers", () => {
  it("belong to books from the library", () => {
    const books = new Set(works.map(bookOf));
    expect(covers.filter(({ book }) => !books.has(book))).toEqual([]);
    expect(new Set(covers.map(({ book }) => book)).size).toBe(covers.length);
  });

  it("fill two shelves", () => {
    expect(covers).toHaveLength(14);
  });
});

describe("motifs", () => {
  it("have the same names as in the library", () => {
    const names = new Map(themes.map(({ pl, en }) => [pl, en]));
    expect(motifs.map(({ pl }) => names.get(pl))).toEqual(motifs.map(({ en }) => en));
  });
});
