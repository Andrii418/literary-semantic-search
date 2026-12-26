import { describe, expect, it } from "vitest";
import { keywordScores, readShard, shardOf, stem, words } from "../src/engine/words";

function shard(entries: [string, number[]][]): Uint8Array {
  const encoder = new TextEncoder();
  const lists = entries.map(([, numbers]) => {
    const bytes: number[] = [];
    let last = 0;
    for (const number of numbers) {
      let step = number - last;
      last = number;
      while (step > 127) {
        bytes.push((step & 127) | 128);
        step >>>= 7;
      }
      bytes.push(step);
    }
    return bytes;
  });
  const head: number[] = [entries.length & 255, entries.length >> 8];
  entries.forEach(([term, numbers], place) => {
    const name = encoder.encode(term);
    head.push(name.length, ...name);
    for (const value of [numbers.length, lists[place].length]) {
      head.push(value & 255, (value >> 8) & 255, (value >> 16) & 255, (value >> 24) & 255);
    }
  });
  return Uint8Array.from([...head, ...lists.flat()]);
}

describe("words", () => {
  it("splits text into lowercase words and stems", () => {
    expect(words("Śmiał się, choć… płakał!")).toEqual(["śmiał", "się", "choć", "płakał"]);
    expect(stem("zazdrosny")).toBe("zazdro");
    expect(stem("żal")).toBe("żal");
  });

  it("puts terms in the same shards as the index builder", () => {
    expect(["zazdro", "miłość", "a"].map((term) => shardOf(term, 1024))).toEqual([277, 288, 300]);
  });

  it("reads the list of passages of a term", () => {
    const found = readShard(shard([["dom", [3, 130, 20000]], ["rzeka", [0, 1, 493056]]]));
    expect(Array.from(found.find("dom")!)).toEqual([3, 130, 20000]);
    expect(Array.from(found.find("rzeka")!)).toEqual([0, 1, 493056]);
    expect(found.find("las")).toBeNull();
  });

  it("gives rare words more weight than common ones", () => {
    const lengths = new Uint8Array(100).fill(20);
    const common = Uint32Array.from({ length: 80 }, (_, place) => place);
    const scores = keywordScores([common, Uint32Array.of(5), null], lengths, 20);
    expect(scores.get(5)!).toBeGreaterThan(scores.get(4)! * 5);
  });
});
