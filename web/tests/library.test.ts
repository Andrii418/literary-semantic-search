import { describe, expect, it } from "vitest";
import { Library, pieces } from "../src/engine/library";
import { catalogue, library, manifest, places, TEXTS } from "./sample";

const flags = (mask: Uint8Array | null) => (mask ? Array.from(mask) : null);

describe("Library", () => {
  it("knows the work, chapter and motifs of every passage", () => {
    expect([0, 1, 2].map((passage) => library.workOf(passage))).toEqual([0, 0, 1]);
    expect([0, 1, 2].map((passage) => library.sectionOf(passage))).toEqual([0, 1, 0]);
    expect([0, 1, 2].map((passage) => library.themesOf(passage))).toEqual([[0, 1], [1], [2]]);
  });

  it("treats volumes of one title as one book", () => {
    const [work] = catalogue.works;
    const volumes = ["Rzeka, tom pierwszy", "Rzeka, tom drugi", "Rzeka. Księga trzecia", "Rzeki"];
    const works = volumes.map((title) => ({ ...work, title, passages: 1 }));
    const { books } = new Library({ ...manifest, passages: 3 }, { ...catalogue, works }, places(), async () => {
      throw new Error();
    });
    expect(new Set(books).size).toBe(2);
    expect(books[0]).toBe(books[2]);
  });

  it("downloads texts in groups", async () => {
    expect(await Promise.all([0, 1, 2].map((passage) => library.text(passage)))).toEqual(TEXTS);
  });

  it("combines filters", () => {
    expect(library.allowed({})).toBeNull();
    expect(flags(library.allowed({ author: "Maria Kowalska" }))).toEqual([1, 1, 0]);
    expect(flags(library.allowed({ epoch: "Modernizm" }))).toEqual([0, 0, 1]);
    expect(flags(library.allowed({ epoch: "Pozytywizm" }))).toEqual([1, 1, 0]);
    expect(flags(library.allowed({ school: true }))).toEqual([0, 0, 1]);
    expect(flags(library.allowed({ theme: 1 }))).toEqual([1, 1, 0]);
    expect(flags(library.allowed({ theme: 0, author: "Adam Zieliński" }))).toEqual([0, 0, 0]);
    expect(flags(library.allowed({ work: 1 }))).toEqual([0, 0, 1]);
    expect(flags(library.allowed({ book: "Maria Kowalska: Rzeka" }))).toEqual([1, 1, 0]);
    expect(flags(library.allowed({ book: "Maria Kowalska: Rzeka", theme: 0 }))).toEqual([1, 0, 0]);
    expect(flags(library.allowed({}, library.bookOf(0)))).toEqual([0, 0, 1]);
  });

  it("keeps the surroundings inside one work", () => {
    expect(library.neighbours(1, 2)).toEqual([0, 1]);
    expect(library.neighbours(2, 2)).toEqual([2]);
  });
});

describe("pieces", () => {
  const cut = (text: string) => pieces(text).map((part) => text.slice(part.start, part.end).trim());

  it("cuts prose into sentences and covers the whole text", () => {
    const text = "Długo patrzył na ciemną wodę. Nikt go wtedy jeszcze nie wołał! Wrócił do domu późną nocą.";
    expect(cut(text)).toEqual([
      "Długo patrzył na ciemną wodę.",
      "Nikt go wtedy jeszcze nie wołał!",
      "Wrócił do domu późną nocą.",
    ]);
    expect(pieces(text).map((part) => text.slice(part.start, part.end)).join("")).toBe(text);
  });

  it("does not leave very short sentences alone", () => {
    expect(cut("Nie. Długo patrzył na ciemną wodę. Tak.")).toHaveLength(1);
  });
});
