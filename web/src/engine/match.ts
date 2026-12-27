import type { MarkedWord } from "./types";

const TOKEN = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;

interface Token {
  word: string;
  start: number;
  end: number;
}

export interface Match {
  likeness: number;
  chain: number;
  start: number;
  end: number;
  book: MarkedWord[];
  quote: MarkedWord[];
}

export function tokens(text: string): Token[] {
  return Array.from(text.matchAll(TOKEN), (found) => ({
    word: found[0].toLowerCase(),
    start: found.index,
    end: found.index + found[0].length,
  }));
}

export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, place) => place);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

function difference(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 0.5 * Math.max(a.length, b.length)) return 1.2;
  const share = distance(a, b) / Math.max(a.length, b.length);
  return share <= 0.5 ? 0.15 + share : 1.2;
}

function longestChain(states: MarkedWord["state"][]): number {
  let longest = 0;
  let current = 0;
  for (const state of states) {
    current = state === "same" ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}

function marked(text: string, parts: Token[], states: MarkedWord["state"][]): MarkedWord[] {
  const result: MarkedWord[] = [];
  let at = 0;
  parts.forEach((part, place) => {
    const state = states[place];
    const last = result[result.length - 1];
    if (last && last.state === state) {
      last.text += text.slice(at, part.end);
    } else {
      if (part.start > at) result.push({ text: text.slice(at, part.start), state: "outside" });
      result.push({ text: text.slice(part.start, part.end), state });
    }
    at = part.end;
  });
  if (at < text.length) result.push({ text: text.slice(at), state: "outside" });
  return result;
}

const OPENED = /[„“”"«»][\s…—–-]*$/;
const CLOSED = /^[\s.,;:!?…—–-]*[”“"«»]/;

export const borrowed = (text: string, { start, end }: Pick<Match, "start" | "end">) =>
  OPENED.test(text.slice(0, start)) || CLOSED.test(text.slice(end));

export function align(quote: string, book: string): Match | null {
  const asked = tokens(quote);
  const real = tokens(book);
  if (!asked.length || !real.length) return null;
  const width = real.length + 1;
  const cost = new Float64Array((asked.length + 1) * width);
  const step = new Uint8Array((asked.length + 1) * width);
  for (let i = 1; i <= asked.length; i++) {
    cost[i * width] = i;
    step[i * width] = 2;
    for (let j = 1; j < width; j++) {
      const swap = cost[(i - 1) * width + j - 1] + difference(asked[i - 1].word, real[j - 1].word);
      const lost = cost[(i - 1) * width + j] + 1;
      const extra = cost[i * width + j - 1] + 0.6;
      const least = Math.min(swap, lost, extra);
      cost[i * width + j] = least;
      step[i * width + j] = least === swap ? 1 : least === lost ? 2 : 3;
    }
  }
  let end = 0;
  for (let j = 1; j < width; j++) {
    if (cost[asked.length * width + j] < cost[asked.length * width + end]) end = j;
  }
  const likeness = Math.max(0, 1 - cost[asked.length * width + end] / asked.length);
  const askedStates: MarkedWord["state"][] = asked.map(() => "added");
  const realStates: MarkedWord["state"][] = real.map(() => "outside");
  let i = asked.length;
  let j = end;
  while (i > 0) {
    const move = step[i * width + j];
    if (move === 1) {
      const state = asked[i - 1].word === real[j - 1].word ? "same" : "changed";
      askedStates[i - 1] = state;
      realStates[j - 1] = state;
      i--;
      j--;
    } else if (move === 2) {
      i--;
    } else {
      realStates[j - 1] = "added";
      j--;
    }
  }
  const first = realStates.findIndex((state) => state !== "outside");
  if (first < 0) return null;
  return {
    likeness,
    chain: longestChain(askedStates),
    start: real[first].start,
    end: real[end - 1].end,
    book: marked(book, real, realStates),
    quote: marked(quote, asked, askedStates),
  };
}
