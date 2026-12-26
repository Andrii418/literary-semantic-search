import type { Answer, Checked, Filter, Mark, Picked, Progress, Timed } from "./types";
import type { Task } from "./worker";

interface Waiting {
  resolve: (value: never) => void;
  reject: (error: Error) => void;
}

const waiting = new Map<number, Waiting>();
const listeners = new Set<(progress: Progress) => void>();
let worker: Worker | null = null;
let counter = 0;
let latest: Progress = { loaded: 0, total: 0, ready: false };

function connected(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event) => {
      const { id, result, time, error, progress } = event.data;
      if (progress) {
        latest = progress;
        listeners.forEach((listener) => listener(latest));
        return;
      }
      const task = waiting.get(id);
      waiting.delete(id);
      if (error !== undefined) task?.reject(new Error(error));
      else task?.resolve({ result, time } as never);
    };
  }
  return worker;
}

function timed<Result>(task: Task): Promise<Timed<Result>> {
  const id = ++counter;
  return new Promise<Timed<Result>>((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    connected().postMessage({ id, task });
  });
}

const ask = async <Result>(task: Task) => (await timed<Result>(task)).result;

export function watch(listener: (progress: Progress) => void): () => void {
  listeners.add(listener);
  listener(latest);
  return () => listeners.delete(listener);
}

export const load = () => ask<boolean>({ type: "load" });

export const search = (text: string, filter: Filter, limit: number) =>
  timed<Answer>({ type: "search", text, filter, limit });

export const similar = (passage: number, filter: Filter, limit: number) =>
  timed<Answer>({ type: "similar", passage, filter, limit });

export const essay = (text: string, filter: Filter, limit: number) =>
  timed<Picked>({ type: "essay", text, filter, limit });

export const check = (text: string) => timed<Checked>({ type: "check", text });

export const context = (passage: number) =>
  ask<{ before: string[]; after: string[] }>({ type: "context", passage });

export const highlight = (query: string | number, text: string) =>
  ask<Mark | null>({ type: "highlight", query, text });
