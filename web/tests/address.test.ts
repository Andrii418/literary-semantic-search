import { describe, expect, it } from "vitest";
import { EMPTY, readAddress, writeAddress } from "../src/address";

describe("address", () => {
  it("brings back what was asked", () => {
    const place = { asked: "miłość & zazdrość, 100% prawdy", like: null };
    expect(readAddress(writeAddress("check", place))).toEqual({ mode: "check", place });
  });

  it("remembers the passage that others are compared with", () => {
    const place = { asked: "samotność", like: 4821 };
    expect(readAddress(writeAddress("search", place))).toEqual({ mode: "search", place });
  });

  it("stays empty on the first page", () => {
    expect(writeAddress("search", EMPTY)).toBe("");
    expect(readAddress("")).toEqual({ mode: "search", place: EMPTY });
  });

  it("ignores values that make no sense", () => {
    expect(readAddress("#mode=other&like=-3&q=+")).toEqual({ mode: "search", place: EMPTY });
    expect(readAddress("#like=99999999999").place.like).toBeNull();
  });
});
