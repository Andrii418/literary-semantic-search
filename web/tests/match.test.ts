import { describe, expect, it } from "vitest";
import { align, borrowed, distance } from "../src/engine/match";

const BOOK = "Litwo! Ojczyzno moja! ty jesteś jak zdrowie;\nIle cię trzeba cenić, ten tylko się dowie,";

const states = (words: { text: string; state: string }[], state: string) =>
  words.filter((word) => word.state === state).map((word) => word.text);

describe("align", () => {
  it("accepts a faithful quote whatever its punctuation and case", () => {
    const match = align("litwo, ojczyzno moja, ty jesteś jak zdrowie", BOOK)!;
    expect(match.likeness).toBe(1);
    expect(BOOK.slice(match.start, match.end)).toBe("Litwo! Ojczyzno moja! ty jesteś jak zdrowie");
  });

  it("marks a word that was changed", () => {
    const match = align("Litwo! Ojczyzno moja! Ty jesteś jak marzenie", BOOK)!;
    expect(match.likeness).toBeLessThan(0.97);
    expect(match.likeness).toBeGreaterThan(0.7);
    expect(states(match.quote, "changed").concat(states(match.quote, "added"))).toEqual(["marzenie"]);
  });

  it("marks a word that was left out", () => {
    const match = align("Ile cię trzeba, ten tylko się dowie", BOOK)!;
    expect(states(match.book, "added")).toEqual(["cenić"]);
    expect(match.likeness).toBeLessThan(0.97);
  });

  it("marks a word that the book does not have", () => {
    const match = align("ty jesteś zawsze jak zdrowie", BOOK)!;
    expect(states(match.quote, "added")).toEqual(["zawsze"]);
  });

  it("joins neighbouring words marked in the same way", () => {
    const match = align("ty jesteś zawsze jak zdrowie", BOOK)!;
    expect(match.quote).toEqual([
      { text: "ty jesteś", state: "same" },
      { text: " ", state: "outside" },
      { text: "zawsze", state: "added" },
      { text: " ", state: "outside" },
      { text: "jak zdrowie", state: "same" },
    ]);
  });

  it("counts the longest run of faithful words", () => {
    expect(align("ty jesteś jak zdrowie, więc wracam do domu", BOOK)!.chain).toBe(4);
    expect(align("ty jesteś zawsze jak zdrowie", BOOK)!.chain).toBe(2);
  });

  it("gives other texts a low score", () => {
    expect(align("Być albo nie być, oto jest pytanie", BOOK)!.likeness).toBeLessThan(0.5);
    expect(align("…", BOOK)).toBeNull();
  });
});

describe("borrowed", () => {
  const inside = (text: string) => borrowed(text, align("ty jesteś jak zdrowie", text)!);

  it("notices quotation marks around the quote", () => {
    expect(inside("Zanucił: „ty jesteś jak zdrowie”.")).toBe(true);
    expect(inside("«…ty jesteś jak zdrowie…» — szepnął")).toBe(true);
    expect(inside("Szepnął: „Litwo, ty jesteś jak zdrowie!”")).toBe(true);
  });

  it("ignores quotation marks further away", () => {
    expect(inside(BOOK)).toBe(false);
    expect(inside("„Dobrze” — odparł. Ty jesteś jak zdrowie, dodał „cicho”.")).toBe(false);
  });
});

describe("distance", () => {
  it("counts changed letters", () => {
    expect(distance("dom", "dom")).toBe(0);
    expect(distance("dom", "tom")).toBe(1);
    expect(distance("", "las")).toBe(3);
  });
});
