import * as ort from "onnxruntime-web/wasm";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { assemble } from "./assemble";
import type { Engine } from "./engine";
import { CACHE, type Read } from "./files";
import type { FileInfo, FileName, Filter, Manifest } from "./types";

export type Task =
  | { type: "load" }
  | { type: "search"; text: string; filter: Filter; limit: number }
  | { type: "similar"; passage: number; filter: Filter; limit: number }
  | { type: "essay"; text: string; filter: Filter; limit: number }
  | { type: "check"; text: string }
  | { type: "context"; passage: number }
  | { type: "highlight"; query: string | number; text: string };

const base = new URL(`${import.meta.env.BASE_URL}data/`, self.location.origin).href;

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: wasmUrl };

let engine: Promise<Engine> | null = null;

async function keptFiles(version: string): Promise<Cache | null> {
  try {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE) && name !== CACHE + version) await caches.delete(name);
    }
    return await caches.open(CACHE + version);
  } catch {
    return null;
  }
}

async function plain(path: string): Promise<Response> {
  const response = await fetch(base + path);
  if (!response.ok) throw new Error(`${response.status} ${path}`);
  return response;
}

function reader(partial: boolean): Read {
  const whole = new Map<string, Promise<ArrayBuffer>>();
  return async (path, start, end) => {
    if (partial) {
      const range = { Range: `bytes=${start}-${end - 1}` };
      const response = await fetch(base + path, { headers: range, cache: "no-store" });
      if (response.status !== 206) throw new Error(`${response.status} ${path}`);
      return response.arrayBuffer();
    }
    if (!whole.has(path)) whole.set(path, plain(path).then((response) => response.arrayBuffer()));
    return (await whole.get(path)!).slice(start, end);
  };
}

async function servesParts(): Promise<boolean> {
  const response = await fetch(`${base}details.bin`, { headers: { Range: "bytes=0-0" }, cache: "no-store" });
  await response.body?.cancel();
  return response.status === 206;
}

async function download(file: FileInfo, kept: Cache | null, count: (bytes: number) => void): Promise<ArrayBuffer> {
  const address = base + file.path;
  const saved = await kept?.match(address);
  if (saved) {
    const content = await saved.arrayBuffer();
    if (content.byteLength === file.bytes) {
      count(file.bytes);
      return content;
    }
  }
  const response = await plain(file.path);
  const content = new Uint8Array(file.bytes);
  const reader = response.body!.getReader();
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > content.length) throw new Error(`size ${file.path}`);
    content.set(value, at);
    at += value.length;
    count(value.length);
  }
  if (at !== file.bytes) throw new Error(`size ${file.path}`);
  try {
    await kept?.put(address, new Response(content));
  } catch {
    count(0);
  }
  return content.buffer;
}

function encoder(session: ort.InferenceSession) {
  let turn: Promise<unknown> = Promise.resolve();
  return (ids: number[]): Promise<Float32Array> => {
    const next = turn.then(async () => {
      const input = new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
      const output = await session.run({ ids: input });
      return Float32Array.from(output.vector.data as Float32Array);
    });
    turn = next.catch(() => undefined);
    return next;
  };
}

async function load(): Promise<Engine> {
  const manifest = (await (await plain("manifest.json")).json()) as Manifest;
  const kept = await keptFiles(manifest.version);
  const names = Object.keys(manifest.files) as FileName[];
  const total = names.reduce((sum, name) => sum + manifest.files[name].bytes, 0);
  let loaded = 0;
  let shown = 0;
  const count = (bytes: number) => {
    loaded += bytes;
    if (loaded - shown > total / 200 || loaded === total) {
      shown = loaded;
      self.postMessage({ progress: { loaded, total, ready: false } });
    }
  };
  const [partial, ...contents] = await Promise.all([
    servesParts(),
    ...names.map((name) => download(manifest.files[name], kept, count)),
  ]);
  const files = Object.fromEntries(names.map((name, place) => [name, contents[place]])) as Record<
    FileName,
    ArrayBuffer
  >;
  const session = await ort.InferenceSession.create(new Uint8Array(files.model), {
    executionProviders: ["wasm"],
  });
  const ready = assemble(manifest, files, encoder(session), reader(partial));
  await ready.encode("start");
  self.postMessage({ progress: { loaded: total, total, ready: true } });
  return ready;
}

function loaded(): Promise<Engine> {
  if (!engine) {
    engine = load();
    engine.catch(() => (engine = null));
  }
  return engine;
}

async function perform(task: Task, ready: Engine): Promise<unknown> {
  switch (task.type) {
    case "load":
      return true;
    case "search":
      return ready.search(task.text, task.filter, task.limit);
    case "similar":
      return ready.similar(task.passage, task.filter, task.limit);
    case "essay":
      return ready.essay(task.text, task.filter, task.limit);
    case "check":
      return ready.check(task.text);
    case "context":
      return ready.context(task.passage);
    case "highlight":
      return ready.bestSentence(await ready.meaning(task.query), task.text);
  }
}

self.onmessage = async (event: MessageEvent<{ id: number; task: Task }>) => {
  const { id, task } = event.data;
  try {
    const ready = await loaded();
    const start = performance.now();
    const result = await perform(task, ready);
    self.postMessage({ id, result, time: performance.now() - start });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
