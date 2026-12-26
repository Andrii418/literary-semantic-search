export type Read = (path: string, start: number, end: number) => Promise<ArrayBuffer>;
export type Blocks = (number: number) => Promise<ArrayBuffer>;
export type Rows = (passages: number[]) => Promise<Map<number, Uint8Array>>;

export const CACHE = "quilldex-";

const NEAR = 24;

export function pack(name: string, table: ArrayBuffer, read: Read): Blocks {
  const places = new Uint32Array(table);
  return (number) => {
    const [part, start, size] = places.subarray(3 * number, 3 * number + 3);
    return read(`${name}-${part}.bin`, start, start + size);
  };
}

export function rows(path: string, width: number, read: Read): Rows {
  return async (passages) => {
    const ranges: { start: number; numbers: number[] }[] = [];
    let last = -Infinity;
    for (const passage of [...passages].sort((a, b) => a - b)) {
      if (passage - last > NEAR) ranges.push({ start: passage, numbers: [] });
      ranges[ranges.length - 1].numbers.push(passage);
      last = passage;
    }
    const found = new Map<number, Uint8Array>();
    await Promise.all(
      ranges.map(async ({ start, numbers }) => {
        const end = numbers[numbers.length - 1] + 1;
        const content = new Uint8Array(await read(path, start * width, end * width));
        for (const number of numbers) {
          found.set(number, content.subarray((number - start) * width, (number - start + 1) * width));
        }
      }),
    );
    return found;
  };
}
