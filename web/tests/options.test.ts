import { describe, expect, it } from "vitest";
import { matching } from "../src/options";

const named = (...labels: string[]) => labels.map((label) => ({ value: label, label }));
const labels = (options: { label: string }[]) => options.map((option) => option.label);

describe("options", () => {
  it("that start with the typed text come first", () => {
    const motifs = named("Deszcz", "Pszczoła", "Szczęście");
    expect(labels(matching(motifs, "szcz", 5))).toEqual(["Szczęście", "Deszcz", "Pszczoła"]);
  });

  it("are found without Polish letters, capitals and punctuation", () => {
    expect(labels(matching(named("Żółw", "Łoś", "„Lalka”"), "zolw", 5))).toEqual(["Żółw"]);
    expect(labels(matching(named("Żółw", "Łoś", "„Lalka”"), "los", 5))).toEqual(["Łoś"]);
    expect(labels(matching(named("Żółw", "Łoś", "„Lalka”"), "LAL", 5))).toEqual(["„Lalka”"]);
  });

  it("are found by the title and the author together", () => {
    const works = [
      { value: "0", label: "Sonety krymskie", hint: "Adam Mickiewicz" },
      { value: "1", label: "Sonety", hint: "William Shakespeare" },
    ];
    expect(labels(matching(works, "mick son", 5))).toEqual(["Sonety krymskie"]);
  });

  it("are all shown, up to a limit, when nothing was typed", () => {
    expect(labels(matching(named("A", "B", "C"), " ", 2))).toEqual(["A", "B"]);
  });
});
