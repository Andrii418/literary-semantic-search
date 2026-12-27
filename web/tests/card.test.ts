import { describe, expect, it } from "vitest";
import { fileName, fitted, quoted, tied, wrapped } from "../src/card";

const measureAt = (size: number) => (text: string) => text.length * size * 0.5;
const cut = (text: string, lines: { start: number; end: number }[]) =>
  lines.map(({ start, end }) => text.slice(start, end));

const PROSE = "Stał nad brzegiem i długo patrzył na ciemną wodę, choć nikt go nie wołał.";
const VERSE = "Stał nad brzegiem,\npatrzył na wodę,\n\nwrócił do domu.";

describe("wrapped", () => {
  it("keeps every word and never leaves the frame", () => {
    const lines = cut(PROSE, wrapped(PROSE, 200, measureAt(20)));
    expect(lines.join(" ")).toBe(PROSE);
    expect(lines.length).toBeGreaterThan(3);
    expect(lines.every((line) => measureAt(20)(line) <= 200)).toBe(true);
  });

  it("keeps the lines of a poem", () => {
    expect(cut(VERSE, wrapped(VERSE, 1000, measureAt(20)))).toEqual(VERSE.split("\n"));
  });
});

describe("tied", () => {
  it("does not leave single letters and dashes at the wrong end of a line", () => {
    expect(tied("Szedł z psem i kotem — w deszczu")).toBe("Szedł z\u00a0psem i\u00a0kotem\u00a0— w\u00a0deszczu");
    expect(tied("— Kto tam?\n— Ja")).toBe("—\u00a0Kto tam?\n—\u00a0Ja");
    expect(tied(PROSE)).toHaveLength(PROSE.length);
  });
});

describe("fitted", () => {
  const box = { width: 900, height: 600 };

  it("makes long quotes smaller", () => {
    const short = fitted("Nikt go nie wołał.", box, 88, measureAt);
    const long = fitted(`${PROSE} ${PROSE} ${PROSE}`, box, 88, measureAt);
    expect(short.size).toBe(88);
    expect(long.size).toBeLessThan(short.size);
    expect(long.lines.length * long.size).toBeLessThan(box.height);
  });

  it("does not break the lines of a poem when they fit", () => {
    const { size, lines } = fitted(VERSE, box, 120, measureAt);
    expect(lines).toHaveLength(4);
    expect(size).toBe(100);
  });

  it("spreads words evenly", () => {
    const [first, second] = cut(PROSE, fitted(PROSE, { width: 900, height: 130 }, 40, measureAt).lines);
    expect(Math.abs(first.length - second.length)).toBeLessThan(10);
  });
});

describe("quoted", () => {
  const text = "Nikt go nie wołał. Wrócił do domu. Była noc.";
  const mark = { start: 19, end: 35 };

  it("takes the highlighted sentence or the whole passage", () => {
    const sentence = quoted({ text, mark }, true);
    expect(sentence).toEqual({ text: "Wrócił do domu.", mark: { start: 0, end: 15 } });
    const passage = quoted({ text, mark }, false);
    expect(passage.text).toBe(text);
    expect(passage.text.slice(passage.mark?.start, passage.mark?.end)).toBe("Wrócił do domu.");
    expect(quoted({ text, mark: null }, true)).toEqual({ text, mark: null });
  });
});

describe("fileName", () => {
  it("has the author and the title", () => {
    expect(fileName({ author: "Bolesław Prus", title: "Lalka, tom drugi" })).toBe("quilldex-boleslaw-prus-lalka-tom-drugi.png");
    expect(fileName({ author: "", title: "Pieśń o Rolandzie" })).toBe("quilldex-piesn-o-rolandzie.png");
  });
});
