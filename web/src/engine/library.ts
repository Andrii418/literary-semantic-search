import type { Blocks } from "./files";
import { words } from "./words";
import type { Catalogue, Filter, Manifest, Work } from "./types";

const SEPARATOR = "\u001e";

export async function unpacked(content: ArrayBuffer): Promise<string> {
  const stream = new Blob([content]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).text();
}

export const bookOf = ({ authors, title }: Pick<Work, "authors" | "title">) => `${authors.join(", ")}: ${title.split(/[,.(]/)[0].trim()}`;

export class Library {
  readonly works: Work[];
  readonly books: string[];
  readonly first: Uint32Array;
  readonly lengths: Uint8Array;
  readonly average: number;
  private readonly sections: Uint16Array;
  private readonly themeStarts: Uint32Array;
  private readonly themeValues: Uint16Array;
  private readonly chunks = new Map<number, Promise<string[]>>();

  constructor(
    readonly manifest: Manifest,
    catalogue: Catalogue,
    places: ArrayBuffer,
    private readonly chunk: Blocks,
  ) {
    const count = manifest.passages;
    this.works = catalogue.works;
    this.books = this.works.map(bookOf);
    this.first = new Uint32Array(this.works.length + 1);
    this.works.forEach((work, number) => (this.first[number + 1] = this.first[number] + work.passages));
    this.sections = new Uint16Array(places, 0, count);
    const values = (places.byteLength - 4 * count) / 2;
    this.themeValues = new Uint16Array(places, 2 * count, values);
    const counts = new Uint8Array(places, 2 * count + 2 * values, count);
    this.lengths = new Uint8Array(places, 3 * count + 2 * values, count);
    this.themeStarts = new Uint32Array(count + 1);
    let sum = 0;
    for (let number = 0; number < count; number++) {
      this.themeStarts[number + 1] = this.themeStarts[number] + counts[number];
      sum += this.lengths[number];
    }
    this.average = sum / count;
  }

  bookOf(passage: number): string {
    return this.books[this.workOf(passage)];
  }

  workOf(passage: number): number {
    let low = 0;
    let high = this.works.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (this.first[middle] <= passage) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  sectionOf(passage: number): number {
    return this.sections[passage];
  }

  themesOf(passage: number): number[] {
    return Array.from(this.themeValues.subarray(this.themeStarts[passage], this.themeStarts[passage + 1]));
  }

  nearness(passage: number, near: Float32Array): number {
    let best = 0;
    const end = this.themeStarts[passage + 1];
    for (let at = this.themeStarts[passage]; at < end; at++) {
      if (near[this.themeValues[at]] > best) best = near[this.themeValues[at]];
    }
    return best;
  }

  allowed(filter: Filter, without?: string): Uint8Array | null {
    const { author, book, work, epoch, theme, school } = filter;
    if (!author && !book && work === undefined && !epoch && theme === undefined && !school && !without) return null;
    const mask = new Uint8Array(this.manifest.passages);
    this.works.forEach((entry, number) => {
      if (this.books[number] === without) return;
      if (book && this.books[number] !== book) return;
      if (work !== undefined && work !== number) return;
      if (author && !entry.authors.includes(author)) return;
      if (epoch && !entry.epoch.split(", ").includes(epoch)) return;
      if (school && !entry.school) return;
      mask.fill(1, this.first[number], this.first[number + 1]);
    });
    if (theme !== undefined) {
      for (let passage = 0; passage < mask.length; passage++) {
        if (!mask[passage]) continue;
        const end = this.themeStarts[passage + 1];
        let found = 0;
        for (let at = this.themeStarts[passage]; at < end; at++) if (this.themeValues[at] === theme) found = 1;
        mask[passage] = found;
      }
    }
    return mask;
  }

  count(filter: Filter, without?: string): number {
    const mask = this.allowed(filter, without);
    return mask ? mask.reduce((sum, value) => sum + value, 0) : this.manifest.passages;
  }

  async text(passage: number): Promise<string> {
    const size = this.manifest.chunk;
    const number = Math.floor(passage / size);
    let texts = this.chunks.get(number);
    if (!texts) {
      texts = this.chunk(number)
        .then(unpacked)
        .then((content) => content.split(SEPARATOR));
      texts.catch(() => this.chunks.delete(number));
      this.chunks.set(number, texts);
    }
    return (await texts)[passage % size];
  }

  neighbours(passage: number, reach: number): number[] {
    const work = this.workOf(passage);
    const start = Math.max(this.first[work], passage - reach);
    const end = Math.min(this.first[work + 1], passage + reach + 1);
    return Array.from({ length: end - start }, (_, place) => start + place);
  }
}

const SENTENCE = /(?<=[.!?…][”»)]*)\s+(?=[„«(—–]?\s?\p{Lu})|\n/gu;

export function pieces(text: string): { start: number; end: number }[] {
  const cuts = [0];
  for (const found of text.matchAll(SENTENCE)) cuts.push(found.index + found[0].length);
  cuts.push(text.length);
  const result: { start: number; end: number }[] = [];
  for (let place = 0; place + 1 < cuts.length; place++) {
    const last = result[result.length - 1];
    const part = { start: cuts[place], end: cuts[place + 1] };
    if (last && words(text.slice(last.start, last.end)).length < 5) last.end = part.end;
    else result.push(part);
  }
  const tail = result[result.length - 1];
  if (result.length > 1 && words(text.slice(tail.start, tail.end)).length < 4) {
    result.pop();
    result[result.length - 1].end = tail.end;
  }
  return result;
}
