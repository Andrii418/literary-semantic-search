import { open, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import * as ort from "onnxruntime-web";
import { assemble } from "../src/engine/assemble";
import type { Engine } from "../src/engine/engine";
import type { Read } from "../src/engine/files";
import type { Catalogue, FileName, Manifest } from "../src/engine/types";

export const DATA = resolve("public/data");

const read: Read = async (path, start, end) => {
  const file = await open(resolve(DATA, path));
  try {
    const content = new Uint8Array(end - start);
    await file.read(content, 0, end - start, start);
    return content.buffer;
  } finally {
    await file.close();
  }
};

export async function json<Result>(path: string): Promise<Result> {
  return JSON.parse(await readFile(path, "utf-8")) as Result;
}

export async function local(): Promise<{ engine: Engine; manifest: Manifest; catalogue: Catalogue }> {
  const manifest = await json<Manifest>(resolve(DATA, "manifest.json"));
  const contents = await Promise.all(
    Object.entries(manifest.files).map(async ([name, { path, bytes }]) => [name, await read(path, 0, bytes)]),
  );
  const files: Record<FileName, ArrayBuffer> = Object.fromEntries(contents);
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(new Uint8Array(files.model), {
    executionProviders: ["wasm"],
  });
  const run = async (ids: number[]) => {
    const input = new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
    const output = await session.run({ ids: input });
    return Float32Array.from(output.vector.data as Float32Array);
  };
  const engine = assemble(manifest, files, run, read);
  return { engine, manifest, catalogue: JSON.parse(new TextDecoder().decode(files.catalogue)) };
}
