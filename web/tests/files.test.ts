import { describe, expect, it } from "vitest";
import { pack, rows, type Read } from "../src/engine/files";

const asked: string[] = [];
const read: Read = async (path, start, end) => {
  asked.push(`${path} ${start}-${end}`);
  return Uint8Array.from({ length: end - start }, (_, place) => (start + place) % 256).buffer;
};

describe("pack", () => {
  it("reads one block out of a large file", async () => {
    asked.length = 0;
    const blocks = pack("texts", Uint32Array.of(0, 0, 4, 0, 4, 3, 1, 0, 5).buffer, read);
    expect(Array.from(new Uint8Array(await blocks(1)))).toEqual([4, 5, 6]);
    expect((await blocks(2)).byteLength).toBe(5);
    expect(asked).toEqual(["texts-0.bin 4-7", "texts-1.bin 0-5"]);
  });
});

describe("rows", () => {
  it("joins close passages into one request", async () => {
    asked.length = 0;
    const found = await rows("details.bin", 2, read)([90, 3, 5]);
    expect(asked).toEqual(["details.bin 6-12", "details.bin 180-182"]);
    expect([3, 5, 90].map((passage) => Array.from(found.get(passage)!))).toEqual([
      [6, 7],
      [10, 11],
      [180, 181],
    ]);
  });

  it("asks for nothing when nothing is missing", async () => {
    asked.length = 0;
    expect((await rows("details.bin", 2, read)([])).size).toBe(0);
    expect(asked).toEqual([]);
  });
});
