export type Language = "pl" | "en";

export interface Work {
  slug: string;
  title: string;
  authors: string[];
  epoch: string;
  genre: string;
  licence: string;
  school: boolean;
  passages: number;
  headings: string[];
}

export interface Theme {
  pl: string;
  en: string;
}

export interface Catalogue {
  works: Work[];
  themes: Theme[];
}

export interface FileInfo {
  path: string;
  bytes: number;
}

export type FileName =
  | "model"
  | "vocabulary"
  | "catalogue"
  | "codes"
  | "centroids"
  | "means"
  | "places"
  | "themes"
  | "texts"
  | "words";

export interface Manifest {
  version: string;
  passages: number;
  works: number;
  dimensions: number;
  parts: number;
  details: number;
  chunk: number;
  shards: number;
  files: Record<FileName, FileInfo>;
}

export interface Filter {
  author?: string;
  work?: number;
  epoch?: string;
  theme?: number;
  school?: boolean;
}

export interface Found {
  passage: number;
  work: number;
  section: number;
  themes: number[];
  text: string;
  score: number;
}

export type WordState = "same" | "changed" | "added" | "outside";

export interface MarkedWord {
  text: string;
  state: WordState;
}

export type Verdict = "exact" | "close" | "partial" | "missing";

export interface Checked {
  verdict: Verdict;
  likeness: number;
  chain: number;
  source: Found | null;
  book: MarkedWord[];
  quote: MarkedWord[];
  nearest: Found[];
}

export interface Answer {
  found: Found[];
  searched: number;
}

export interface Picked {
  themes: number[];
  found: Found[];
}

export interface Timed<Result> {
  result: Result;
  time: number;
}

export interface Mark {
  start: number;
  end: number;
}

export interface Entry {
  passage: number;
  text: string;
  author: string;
  title: string;
  slug: string;
  epoch: string;
  heading: string;
  licence: string;
  themes: { id: number; pl: string; en: string }[];
  mark: Mark | null;
}

export interface Example {
  pl: string;
  en: string;
  entries: Entry[];
}

export interface Measures {
  passages: number;
  works: number;
  authors: number;
  bytes: number;
  scenes: number;
  quotes: { found: number; count: number; refused: number; strangers: number };
}

export interface Progress {
  loaded: number;
  total: number;
  ready: boolean;
}
