import { describe, expect, it } from "vitest";
import { dot, top, VectorIndex } from "../src/engine/vectors";

const FIRST = Uint32Array.of(0, 25, 60);
const COUNT = 60;
const PARTS = 3;
const SIZE = 6;
const WIDTH = SIZE / PARTS;

let state = 7;
const random = () => {
  state = (state * 1103515245 + 12345) % 2147483648;
  return state / 2147483648;
};

const codes = Uint8Array.from({ length: COUNT * PARTS }, () => Math.floor(random() * 256));
const centroids = Float32Array.from({ length: 2 * 256 * SIZE }, () => random() - 0.5);
const scales = Float32Array.of(0.004, 0.002);
const small = Int8Array.from({ length: 2 * SIZE }, () => Math.round(random() * 254 - 127));
const means = Uint8Array.of(...new Uint8Array(scales.buffer), ...new Uint8Array(small.buffer)).buffer;
const index = new VectorIndex(codes, centroids.buffer, means, FIRST, PARTS, SIZE);
const query = Float32Array.from({ length: SIZE }, () => random() - 0.5);

const workOf = (number: number) => (number < FIRST[1] ? 0 : 1);

function rough(number: number): Float32Array {
  const work = workOf(number);
  return Float32Array.from({ length: SIZE }, (_, place) => {
    const part = Math.floor(place / WIDTH);
    const code = codes[part * COUNT + number];
    return centroids[(part * 256 + code) * WIDTH + (place % WIDTH)] + small[work * SIZE + place] * scales[work];
  });
}

describe("VectorIndex", () => {
  it("scores passages like a dot product with their restored vectors", () => {
    const scores = index.scores(query);
    for (let number = 0; number < COUNT; number++) {
      expect(scores[number]).toBeCloseTo(dot(rough(number), query), 5);
    }
  });

  it("adds the finer record of a passage to the rough one", () => {
    const details = Uint8Array.of(200, 7);
    const restored = index.restored(31, workOf(31), details);
    rough(31).forEach((value, place) => {
      const part = Math.floor(place / 3);
      const fine = centroids[256 * SIZE + (part * 256 + details[part]) * 3 + (place % 3)];
      expect(restored[place]).toBeCloseTo(value + fine, 5);
    });
  });
});

describe("top", () => {
  const scores = Float32Array.from({ length: 500 }, () => Math.round(random() * 100) / 100);
  const sorted = Array.from(scores.keys()).sort((a, b) => scores[b] - scores[a] || a - b);

  it("returns the best passages in order", () => {
    expect(top(scores, 25, null)).toEqual(sorted.slice(0, 25));
    expect(top(scores, 1000, null)).toEqual(sorted);
  });

  it("looks only at allowed passages", () => {
    const allowed = Uint8Array.from(scores, (_, number) => number % 3 === 0 ? 1 : 0);
    expect(top(scores, 10, allowed)).toEqual(sorted.filter((number) => number % 3 === 0).slice(0, 10));
  });
});
