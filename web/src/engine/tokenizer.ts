export interface Vocabulary {
  pieces: string[];
  scores: number[];
}

const SPACE = "\u2581";
const START = 0;
const END = 2;
const UNKNOWN = 3;
const REMOVED = /[\u0001-\u0008\u000b\u000e-\u001f\u007f\u008f\u009f\u00ad]/g;
const BLANKS = /[\s\u200b-\u200f\u2581\ufffd]+/g;

export class Tokenizer {
  private readonly ids = new Map<string, number>();
  private readonly scores: number[];
  private readonly longest: number;
  private readonly unknownScore: number;

  constructor(vocabulary: Vocabulary) {
    let longest = 1;
    let lowest = 0;
    vocabulary.pieces.forEach((piece, id) => {
      if (id > UNKNOWN) {
        this.ids.set(piece, id);
        longest = Math.max(longest, Array.from(piece).length);
      }
      lowest = Math.min(lowest, vocabulary.scores[id]);
    });
    this.scores = vocabulary.scores;
    this.longest = longest;
    this.unknownScore = lowest - 10;
  }

  encode(text: string): number[] {
    const clean = text.replace(REMOVED, "").replace(BLANKS, " ").normalize("NFKC").replace(BLANKS, " ").trim();
    return clean ? clean.split(" ").flatMap((word) => this.split(SPACE + word)) : [];
  }

  prompt(prefix: string, text: string, limit: number): number[] {
    const head = [START, ...this.encode(prefix)];
    return [...head, ...this.encode(text).slice(0, limit - head.length - 1), END];
  }

  private split(word: string): number[] {
    const letters = Array.from(word);
    const size = letters.length;
    const best = new Float64Array(size + 1).fill(-Infinity);
    const from = new Int32Array(size + 1);
    const piece = new Int32Array(size + 1);
    best[0] = 0;
    for (let start = 0; start < size; start++) {
      let single = false;
      let part = "";
      for (let end = start + 1; end <= Math.min(size, start + this.longest); end++) {
        part += letters[end - 1];
        const id = this.ids.get(part);
        if (id === undefined) continue;
        if (end === start + 1) single = true;
        const score = best[start] + this.scores[id];
        if (score > best[end]) {
          best[end] = score;
          from[end] = start;
          piece[end] = id;
        }
      }
      if (!single && best[start] + this.unknownScore > best[start + 1]) {
        best[start + 1] = best[start] + this.unknownScore;
        from[start + 1] = start;
        piece[start + 1] = UNKNOWN;
      }
    }
    const path: number[] = [];
    for (let end = size; end > 0; end = from[end]) {
      if (piece[end] !== UNKNOWN || path[path.length - 1] !== UNKNOWN) path.push(piece[end]);
    }
    return path.reverse();
  }
}
