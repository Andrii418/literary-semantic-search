import { ageOf } from "./epochs";
import type { Blocks, Rows } from "./files";
import { type Library, pieces } from "./library";
import { align, borrowed, type Match } from "./match";
import type { Tokenizer } from "./tokenizer";
import { closeness, closest } from "./themes";
import type { Answer, Checked, Filter, Found, Manifest, Mark, Picked, Verdict } from "./types";
import { dot, top, type VectorIndex } from "./vectors";
import { keywordScores, readShard, shardOf, stem, words, type Shard } from "./words";

export type Encode = (ids: number[]) => Promise<Float32Array>;

const LONGEST = 160;
const QUERY = "query: ";
const DEPTH = 60;
const PER_BOOK = 2;
const KEPT = 4000;
const CANDIDATES = 12;
const COMPARED = 8;
const WORDS_IN_PASSAGE = 60;
const CLOSE = 0.7;
const SOLID = 5;
const THEMES = 5;
const THEME_WEIGHT = 0.2;

export interface Asked {
  vector: Float32Array;
  handicap: number;
}

interface Preference {
  skipped?: number;
  without?: string;
  near?: Float32Array;
}

export interface Ranked {
  passage: number;
  score: number;
}

const narrowed = ({ author, book, work }: Filter) => Boolean(author || book) || work !== undefined;

function verdictOf(match: Match | undefined): Verdict {
  if (!match) return "missing";
  if (match.likeness === 1) return "exact";
  if (match.likeness >= CLOSE) return "close";
  return match.chain >= SOLID ? "partial" : "missing";
}

interface Aligned {
  passages: number[];
  starts: number[];
  match: Match;
  age: number;
  borrowed: boolean;
}

const surer = (a: Aligned, b: Aligned) =>
  a.match.likeness - b.match.likeness || b.age - a.age || Number(b.borrowed) - Number(a.borrowed);

interface Located {
  passage: number;
  text: string;
  match: Match;
}

export class Engine {
  private readonly opened = new Map<number, Promise<Shard>>();
  private readonly known = new Map<number, Float32Array>();
  private asked: { query: string | number; vector: Float32Array } | null = null;

  constructor(
    private readonly manifest: Manifest,
    readonly library: Library,
    private readonly tokenizer: Tokenizer,
    private readonly index: VectorIndex,
    private readonly themes: Int8Array,
    private readonly run: Encode,
    private readonly shards: Blocks,
    private readonly details: Rows,
  ) {}

  encode(text: string): Promise<Float32Array> {
    return this.run(this.tokenizer.prompt(QUERY, text, LONGEST));
  }

  private async vectors(passages: number[]): Promise<Float32Array[]> {
    if (this.known.size > KEPT) this.known.clear();
    const known = this.known;
    const missing = passages.filter((passage) => !known.has(passage));
    for (const [passage, details] of await this.details(missing)) {
      known.set(passage, this.index.restored(passage, this.library.workOf(passage), details));
    }
    return passages.map((passage) => known.get(passage)!);
  }

  private rough(asked: Asked[]): Float32Array {
    const total = this.index.scores(asked[0].vector);
    for (const { vector, handicap } of asked.slice(1)) {
      const scores = this.index.scores(vector);
      for (let number = 0; number < total.length; number++) {
        if (scores[number] - handicap > total[number]) total[number] = scores[number] - handicap;
      }
    }
    return total;
  }

  async order(asked: Asked[], filter: Filter, size: number, preference: Preference = {}): Promise<Ranked[]> {
    const { skipped, without, near } = preference;
    const bonus = (passage: number) => (near ? THEME_WEIGHT * this.library.nearness(passage, near) : 0);
    const scores = this.rough(asked);
    if (near) for (let passage = 0; passage < scores.length; passage++) scores[passage] += bonus(passage);
    const order = top(scores, Math.max(size, DEPTH) + 1, this.library.allowed(filter, without)).filter(
      (passage) => passage !== skipped,
    );
    const best = order.slice(0, DEPTH);
    const vectors = await this.vectors(best);
    const checked = best.map((passage, place) => ({
      passage,
      score:
        bonus(passage) + Math.max(...asked.map(({ vector, handicap }) => dot(vector, vectors[place]) - handicap)),
    }));
    checked.sort((a, b) => b.score - a.score);
    return [...checked, ...order.slice(DEPTH).map((passage) => ({ passage, score: scores[passage] }))];
  }

  async found(passage: number, score: number): Promise<Found> {
    return {
      passage,
      score,
      work: this.library.workOf(passage),
      section: this.library.sectionOf(passage),
      themes: this.library.themesOf(passage),
      text: await this.library.text(passage),
    };
  }

  private spread(order: Ranked[], limit: number, perBook: number): Promise<Found[]> {
    const taken = new Map<string, number[]>();
    const chosen: Ranked[] = [];
    for (const item of order) {
      const book = this.library.bookOf(item.passage);
      const others = taken.get(book) ?? [];
      if (others.length >= perBook || others.some((other) => Math.abs(other - item.passage) <= 1)) continue;
      taken.set(book, [...others, item.passage]);
      chosen.push(item);
      if (chosen.length === limit) break;
    }
    return Promise.all(chosen.map(({ passage, score }) => this.found(passage, score)));
  }

  private async nearest(
    query: string | number,
    filter: Filter,
    limit: number,
    preference: Preference = {},
  ): Promise<Answer> {
    const asked = [{ vector: await this.meaning(query), handicap: 0 }];
    const order = await this.order(asked, filter, limit * 12, preference);
    const found = await this.spread(order, limit, narrowed(filter) ? limit : PER_BOOK);
    return { found, searched: this.library.count(filter, preference.without) };
  }

  search(text: string, filter: Filter, limit: number): Promise<Answer> {
    return this.nearest(text, filter, limit);
  }

  similar(passage: number, filter: Filter, limit: number): Promise<Answer> {
    const without = narrowed(filter) ? undefined : this.library.bookOf(passage);
    return this.nearest(passage, filter, limit, { skipped: passage, without });
  }

  async context(passage: number): Promise<{ before: string[]; after: string[] }> {
    const numbers = this.library.neighbours(passage, 2);
    const texts = await Promise.all(numbers.map((number) => this.library.text(number)));
    const at = numbers.indexOf(passage);
    return { before: texts.slice(0, at), after: texts.slice(at + 1) };
  }

  async meaning(query: string | number): Promise<Float32Array> {
    if (this.asked?.query === query) return this.asked.vector;
    const vector = typeof query === "string" ? await this.encode(query) : (await this.vectors([query]))[0];
    this.asked = { query, vector };
    return vector;
  }

  async bestSentence(vector: Float32Array, text: string): Promise<Mark | null> {
    const parts = pieces(text);
    if (parts.length < 2) return null;
    let best = parts[0];
    let highest = -Infinity;
    for (const part of parts) {
      const score = dot(vector, await this.encode(text.slice(part.start, part.end)));
      if (score > highest) [highest, best] = [score, part];
    }
    return best;
  }

  async essay(text: string, filter: Filter, limit: number): Promise<Picked> {
    const whole = text.trim();
    const parts = pieces(whole).map((part) => whole.slice(part.start, part.end));
    const asked: Asked[] = [{ vector: await this.encode(whole), handicap: 0 }];
    if (parts.length > 1) {
      for (const part of parts.slice(0, 8)) asked.push({ vector: await this.encode(part), handicap: 0.02 });
    }
    const near = closeness(asked[0].vector, this.themes);
    const order = await this.order(asked, filter, limit * 25, { near });
    return { themes: closest(near, THEMES), found: await this.spread(order, limit, 1) };
  }

  private shard(number: number): Promise<Shard> {
    let shard = this.opened.get(number);
    if (!shard) {
      shard = this.shards(number).then((content) => readShard(new Uint8Array(content)));
      shard.catch(() => this.opened.delete(number));
      this.opened.set(number, shard);
    }
    return shard;
  }

  private async byWords(text: string, size: number): Promise<number[]> {
    const terms = [...new Set(words(text).map(stem))].slice(0, 60);
    const lists = await Promise.all(
      terms.map(async (term) => (await this.shard(shardOf(term, this.manifest.shards))).find(term)),
    );
    const scores = keywordScores(lists, this.library.lengths, this.library.average);
    return [...scores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, size)
      .map(([number]) => number);
  }

  private async joined(passages: number[]): Promise<{ text: string; starts: number[] }> {
    const starts: number[] = [];
    let text = "";
    for (const part of await Promise.all(passages.map((passage) => this.library.text(passage)))) {
      if (starts.length) text += "\n";
      starts.push(text.length);
      text += part;
    }
    return { text, starts };
  }

  private async locate(quote: string, candidates: number[]): Promise<Located | null> {
    const asked = words(quote);
    const terms = [...new Set(asked.map(stem))];
    const reach = 1 + Math.floor(asked.length / WORDS_IN_PASSAGE);
    const windows = await Promise.all(
      candidates.map(async (candidate) => {
        const passages = this.library.neighbours(candidate, reach);
        const window = await this.joined(passages);
        const own = new Set(words(window.text).map(stem));
        return { ...window, passages, shared: terms.filter((term) => own.has(term)).length };
      }),
    );
    windows.sort((a, b) => b.shared - a.shared);
    let best: Aligned | null = null;
    for (const { passages, starts, text } of windows.slice(0, COMPARED)) {
      const match = align(quote, text);
      if (!match) continue;
      const age = ageOf(this.library.works[this.library.workOf(passages[0])].epoch);
      const aligned = { passages, starts, match, age, borrowed: borrowed(text, match) };
      if (!best || surer(aligned, best) > 0) best = aligned;
    }
    if (!best) return null;
    const { passages, starts, match } = best;
    const touched = passages.filter(
      (_, place) => starts[place] < match.end && (starts[place + 1] ?? Infinity) > match.start,
    );
    const { text } = await this.joined(touched);
    return { passage: touched[0], text, match: align(quote, text) ?? match };
  }

  async check(text: string): Promise<Checked> {
    const quote = text.trim().replace(/^[„“”"«»'\s]+|[„“”"«»'\s]+$/g, "");
    const [vector, exact] = await Promise.all([this.encode(quote), this.byWords(quote, CANDIDATES)]);
    const near = await this.order([{ vector, handicap: 0 }], {}, DEPTH);
    const candidates = [...exact, ...near.slice(0, CANDIDATES).map(({ passage }) => passage)];
    const located = await this.locate(quote, [...new Set(candidates)]);
    const verdict = verdictOf(located?.match);
    const { likeness, chain } = located?.match ?? { likeness: 0, chain: 0 };
    if (!located || verdict === "missing") {
      const nearest = await this.spread(near, 3, 1);
      return { verdict, likeness, chain, source: null, book: [], quote: [], nearest };
    }
    return {
      verdict,
      likeness,
      chain,
      source: { ...(await this.found(located.passage, likeness)), text: located.text },
      book: located.match.book,
      quote: located.match.quote,
      nearest: [],
    };
  }
}
