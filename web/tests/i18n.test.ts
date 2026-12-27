import { describe, expect, it } from "vitest";
import { ageOf, EPOCHS } from "../src/engine/epochs";
import { epochName, filled, grouped, licenceOf, seconds, texts } from "../src/i18n";

function leaves(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  return Object.entries(value as object).flatMap(([key, inner]) => leaves(inner, `${path}.${key}`));
}

const names = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

describe("texts", () => {
  it("have the same parts and values in both languages", () => {
    const polish = leaves(texts.pl);
    const english = leaves(texts.en);
    expect(english.map(([path]) => path)).toEqual(polish.map(([path]) => path));
    expect(english.map(([, text]) => names(text))).toEqual(polish.map(([, text]) => names(text)));
  });

  it("are filled with values", () => {
    expect(filled("{found} z {count}", { found: 3, count: 4 })).toBe("3 z 4");
    expect(filled("{found} z {count}", { found: 3 })).toBe("3 z {count}");
  });

  it("show numbers the way each language does", () => {
    expect(grouped(493057, "pl")).toBe("493\u00a0057");
    expect(grouped(493057, "en")).toBe("493,057");
    expect(seconds(1254, "pl")).toBe("1,25");
    expect(seconds(80, "en")).toBe("0.08");
  });

  it("translate periods and licences", () => {
    expect(epochName("Romantyzm, Pozytywizm", "en")).toBe("Romanticism, Positivism");
    expect(epochName("Romantyzm", "pl")).toBe("Romantyzm");
    expect(EPOCHS.filter((name) => epochName(name, "en") === name)).toEqual([]);
    expect(licenceOf("domena publiczna", "en")).toEqual({ name: "public domain", address: undefined });
    expect(licenceOf("CC BY-SA 3.0", "pl").address).toContain("creativecommons.org");
  });

  it("put periods in order of time", () => {
    expect(ageOf("Barok")).toBeLessThan(ageOf("Modernizm, Dwudziestolecie międzywojenne"));
    expect(ageOf("Modernizm, Dwudziestolecie międzywojenne")).toBeLessThan(ageOf("Dwudziestolecie międzywojenne"));
    expect(ageOf("")).toBeGreaterThan(ageOf("Współczesność"));
  });
});
