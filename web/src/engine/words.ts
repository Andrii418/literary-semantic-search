const LETTERS = /[\p{L}\p{N}]+/gu;
const STEM = 6;

export function words(text: string): string[] {
  return text.toLowerCase().match(LETTERS) ?? [];
}

export function stem(word: string): string {
  return Array.from(word).slice(0, STEM).join("");
}

export function shardOf(term: string, shards: number): number {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(term)) hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  return hash % shards;
}

export interface Shard {
  find(term: string): Uint32Array | null;
}

export function readShard(content: Uint8Array): Shard {
  const view = new DataView(content.buffer, content.byteOffset, content.byteLength);
  const decoder = new TextDecoder();
  const places = new Map<string, { count: number; start: number }>();
  const size = view.getUint16(0, true);
  let at = 2;
  let start = 0;
  for (let entry = 0; entry < size; entry++) {
    const length = content[at];
    const term = decoder.decode(content.subarray(at + 1, at + 1 + length));
    at += 1 + length;
    places.set(term, { count: view.getUint32(at, true), start });
    start += view.getUint32(at + 4, true);
    at += 8;
  }
  const data = content.subarray(at);
  return {
    find(term) {
      const place = places.get(term);
      if (!place) return null;
      const numbers = new Uint32Array(place.count);
      let last = 0;
      let cursor = place.start;
      for (let order = 0; order < place.count; order++) {
        let step = 0;
        let shift = 0;
        let byte: number;
        do {
          byte = data[cursor++];
          step |= (byte & 127) << shift;
          shift += 7;
        } while (byte > 127);
        last += step;
        numbers[order] = last;
      }
      return numbers;
    },
  };
}

export function keywordScores(
  lists: (Uint32Array | null)[],
  lengths: Uint8Array,
  average: number,
): Map<number, number> {
  const total = new Map<number, number>();
  for (const list of lists) {
    if (!list) continue;
    const rarity = Math.log(1 + (lengths.length - list.length + 0.5) / (list.length + 0.5));
    for (const number of list) {
      const weight = (rarity * 2.2) / (1 + 1.2 * (0.25 + (0.75 * lengths[number]) / average));
      total.set(number, (total.get(number) ?? 0) + weight);
    }
  }
  return total;
}
