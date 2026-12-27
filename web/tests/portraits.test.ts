import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Catalogue } from "../src/engine/types";
import { initialsOf, portraitOf, portraits } from "../src/portraits";

const { works }: Catalogue = JSON.parse(readFileSync("public/data/catalogue.json", "utf-8"));
const authors = [...new Set(works.flatMap((work) => work.authors))];

describe("portraits", () => {
  it("all belong to authors from the library", () => {
    const used = new Set(authors.map(portraitOf).filter(Boolean));
    expect(used.size).toBe(portraits.size);
    expect(portraits.size).toBeGreaterThan(100);
  });

  it("show the first author", () => {
    expect(portraitOf("Eliza Orzeszkowa, Zygmunt Przybylski")).toBe(portraitOf("Eliza Orzeszkowa"));
    expect(portraitOf("Eliza Orzeszkowa")).toContain("eliza-orzeszkowa");
    expect(portraitOf("Maria Kowalska")).toBeUndefined();
    expect(portraitOf("")).toBeUndefined();
  });

  it("are replaced by initials", () => {
    expect(initialsOf("George Orwell")).toBe("GO");
    expect(initialsOf("Konstanty Ildefons Gałczyński")).toBe("KG");
    expect(initialsOf("Klementyna z Tańskich Hoffmanowa")).toBe("KH");
    expect(initialsOf("Łukasz Orbitowski, Jacek Świdziński")).toBe("ŁO");
    expect(initialsOf("Homer")).toBe("H");
    expect(initialsOf("")).toBe("");
  });

  it("have initials for every author without a picture", () => {
    expect(authors.filter((author) => !portraitOf(author) && !initialsOf(author))).toEqual([]);
  });
});
