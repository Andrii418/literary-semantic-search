import { useCallback, useEffect, useRef, useState } from "react";
import * as engine from "./engine/client";
import { CACHE } from "./engine/files";
import type { Catalogue, Manifest, Measures, Progress, Timed } from "./engine/types";

export async function readData<Result>(path: string): Promise<Result> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`);
  if (!response.ok) throw new Error(`${response.status} ${path}`);
  return response.json() as Promise<Result>;
}

export function useData<Result>(path: string): Result | null {
  const [value, setValue] = useState<Result | null>(null);
  useEffect(() => {
    let live = true;
    readData<Result>(path).then(
      (result) => live && setValue(result),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [path]);
  return value;
}

export const useCatalogue = () => useData<Catalogue>("catalogue.json");
export const useMeasures = () => useData<Measures>("measures.json");

export function useProgress(): Progress {
  const [progress, setProgress] = useState<Progress>({ loaded: 0, total: 0, ready: false });
  useEffect(() => engine.watch(setProgress), []);
  return progress;
}

async function alreadyDownloaded(): Promise<boolean> {
  const { version, files } = await readData<Manifest>("manifest.json");
  if (!(await caches.has(CACHE + version))) return false;
  const kept = await (await caches.open(CACHE + version)).keys();
  return kept.length >= Object.keys(files).length;
}

export function useFirstVisit(): boolean {
  const [first, setFirst] = useState(false);
  useEffect(() => {
    let live = true;
    const start = async () => {
      const known = await alreadyDownloaded().catch(() => false);
      if (!live) return;
      if (known) await engine.load();
      else setFirst(true);
    };
    start().catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return first;
}

export function warmUp(): void {
  const connection = (navigator as { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData || !window.matchMedia("(pointer: fine)").matches) return;
  engine.load().catch(() => undefined);
}

export interface Work<Result> {
  state: "idle" | "busy" | "done" | "failed";
  result: Result | null;
  time: number;
}

type Show<Result> = (better: Result) => boolean;

export function useTask<Result>() {
  const [work, setWork] = useState<Work<Result>>({ state: "idle", result: null, time: 0 });
  const turn = useRef(0);

  const start = useCallback(
    async (task: () => Promise<Timed<Result>>, improve?: (result: Result, show: Show<Result>) => Promise<void>) => {
      const own = ++turn.current;
      const current = () => own === turn.current;
      setWork((last) => ({ ...last, state: "busy" }));
      try {
        const { result, time } = await task();
        if (!current()) return;
        setWork({ state: "done", result, time });
        const show = (better: Result) => {
          if (current()) setWork({ state: "done", result: better, time });
          return current();
        };
        improve?.(result, show).catch(() => undefined);
      } catch {
        if (current()) setWork((last) => ({ ...last, state: "failed" }));
      }
    },
    [],
  );

  const reset = useCallback(() => {
    turn.current++;
    setWork({ state: "idle", result: null, time: 0 });
  }, []);

  return { work, start, reset };
}
