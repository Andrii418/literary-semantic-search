import { describe, expect, it } from "vitest";
import { closeness, closest } from "../src/engine/themes";

const themes = Int8Array.of(127, 0, 90, 90, 0, 127, -127, 0);

describe("motifs", () => {
  it("are compared with the paragraph on a scale from zero to one", () => {
    const near = closeness(Float32Array.of(1, 0), themes);
    expect(near[0]).toBeGreaterThan(near[1]);
    expect(near[3]).toBe(0);
    expect(Math.max(...near)).toBeLessThanOrEqual(1);
  });

  it("are listed from the closest one, without the distant ones", () => {
    expect(closest(closeness(Float32Array.of(1, 0), themes), 5)).toEqual([0, 1]);
    expect(closest(Float32Array.of(0.2, 0.9, 0.5), 2)).toEqual([1, 2]);
  });

  it("do not favour anything when all are equally close", () => {
    expect(closest(closeness(Float32Array.of(0, 0), themes), 5)).toEqual([]);
  });
});
