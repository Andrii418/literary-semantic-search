import type { Catalogue, Entry, Found, Mark, MarkedWord } from "./engine/types";

type Highlight = (query: string | number, text: string) => Promise<Mark | null>;

const KEPT = 500;
const known = new Map<string, Mark | null>();
const keyOf = (query: string | number, passage: number) => `${passage} ${query}`;

export function toEntry(found: Found, catalogue: Catalogue, query?: string | number): Entry {
  const work = catalogue.works[found.work];
  return {
    passage: found.passage,
    text: found.text,
    author: work.authors.join(", "),
    title: work.title,
    slug: work.slug,
    epoch: work.epoch,
    heading: work.headings[found.section] ?? "",
    licence: work.licence,
    themes: found.themes.map((id) => ({ id, ...catalogue.themes[id] })),
    mark: (query !== undefined && known.get(keyOf(query, found.passage))) || null,
  };
}

export function markOf(words: MarkedWord[]): Mark | null {
  const inside = words.flatMap(({ state }, place) => (state === "outside" ? [] : [place]));
  if (!inside.length) return null;
  const lengthOf = (count: number) => words.slice(0, count).reduce((sum, { text }) => sum + text.length, 0);
  return { start: lengthOf(inside[0]), end: lengthOf(inside[inside.length - 1] + 1) };
}

export async function markSentences(
  query: string | number,
  entries: Entry[],
  highlight: Highlight,
  show: (entries: Entry[]) => boolean,
): Promise<void> {
  let current = entries;
  for (const { passage, text } of entries) {
    const key = keyOf(query, passage);
    if (known.has(key)) continue;
    const mark = await highlight(query, text);
    if (known.size >= KEPT) known.clear();
    known.set(key, mark);
    current = current.map((entry) => (entry.passage === passage ? { ...entry, mark } : entry));
    if (!show(current)) return;
  }
}

export function workOf(passage: number, catalogue: Catalogue): Catalogue["works"][number] | null {
  let end = 0;
  for (const work of catalogue.works) {
    end += work.passages;
    if (passage < end) return work;
  }
  return null;
}
