import { describe, expect, it, vi } from "vitest";
import type { Found, Mark } from "../src/engine/types";
import { markOf, markSentences, toEntry, workOf } from "../src/entries";
import { catalogue, TEXTS } from "./sample";

const found = (passage: number, work: number): Found => ({
  passage,
  work,
  section: 0,
  themes: [],
  text: TEXTS[passage],
  score: 1,
});

describe("entries", () => {
  it("know which work a passage comes from", () => {
    expect([0, 1, 2, 3].map((passage) => workOf(passage, catalogue)?.title)).toEqual([
      "Rzeka",
      "Rzeka",
      "Śmiech",
      undefined,
    ]);
  });

  it("find the place of a checked quote", () => {
    const words = [
      { text: "Stał ", state: "outside" as const },
      { text: "nad", state: "same" as const },
      { text: " ", state: "outside" as const },
      { text: "rzeką", state: "changed" as const },
      { text: ".", state: "outside" as const },
    ];
    expect(markOf(words)).toEqual({ start: 5, end: 14 });
    expect(markOf([])).toBeNull();
  });

  it("get their best sentences one by one and keep them for later", async () => {
    const entries = [found(0, 0), found(2, 1)].map((item) => toEntry(item, catalogue, "woda"));
    const highlight = vi.fn(async (_: string | number, text: string): Promise<Mark> => ({ start: 0, end: text.length }));
    const shown: (Mark | null)[][] = [];
    await markSentences("woda", entries, highlight, (better) => {
      shown.push(better.map((entry) => entry.mark));
      return true;
    });
    const [first, second] = [0, 2].map((passage) => ({ start: 0, end: TEXTS[passage].length }));
    expect(shown).toEqual([
      [first, null],
      [first, second],
    ]);
    expect(toEntry(found(2, 1), catalogue, "woda").mark).toEqual(second);
    expect(toEntry(found(2, 1), catalogue, "ogień").mark).toBeNull();
    await markSentences("woda", entries, highlight, () => true);
    expect(highlight).toHaveBeenCalledTimes(2);
  });

  it("stop looking for sentences when the results are no longer shown", async () => {
    const entries = [found(0, 0), found(1, 0), found(2, 1)].map((item) => toEntry(item, catalogue, "dom"));
    const highlight = vi.fn(async (): Promise<Mark> => ({ start: 0, end: 4 }));
    await markSentences("dom", entries, highlight, () => false);
    expect(highlight).toHaveBeenCalledTimes(1);
  });
});
