import { Library } from "../src/engine/library";
import type { Catalogue, Manifest } from "../src/engine/types";

export const TEXTS = [
  "Stał nad brzegiem i długo patrzył na ciemną wodę.",
  "Nikt go nie wołał, więc wrócił do domu dopiero późną nocą.",
  "Śmiał się głośno, choć w oczach miał łzy.",
];

export const catalogue: Catalogue = {
  works: [
    {
      slug: "rzeka",
      title: "Rzeka",
      authors: ["Maria Kowalska"],
      epoch: "Romantyzm, Pozytywizm",
      genre: "Powieść",
      licence: "domena publiczna",
      school: false,
      passages: 2,
      headings: ["", "Rozdział pierwszy"],
    },
    {
      slug: "smiech",
      title: "Śmiech",
      authors: ["Adam Zieliński"],
      epoch: "Modernizm",
      genre: "Nowela",
      licence: "domena publiczna",
      school: true,
      passages: 1,
      headings: [""],
    },
  ],
  themes: [
    { pl: "Rzeka", en: "River" },
    { pl: "Samotność", en: "Loneliness" },
    { pl: "Śmiech", en: "Laughter" },
  ],
};

const NOTHING = { path: "", bytes: 0 };

export const manifest: Manifest = {
  version: "test",
  passages: 3,
  works: 2,
  dimensions: 4,
  parts: 2,
  details: 2,
  chunk: 2,
  shards: 1024,
  files: {
    model: NOTHING,
    vocabulary: NOTHING,
    catalogue: NOTHING,
    codes: NOTHING,
    centroids: NOTHING,
    means: NOTHING,
    places: NOTHING,
    themes: NOTHING,
    texts: NOTHING,
    words: NOTHING,
  },
};

const sections = Uint16Array.of(0, 1, 0);
const themes = Uint16Array.of(0, 1, 1, 2);
const counts = Uint8Array.of(2, 1, 1);
const lengths = Uint8Array.of(9, 11, 8);

export async function packed(text: string): Promise<ArrayBuffer> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}

export function places(): ArrayBuffer {
  const parts = [sections, themes, counts, lengths].map(
    (part) => new Uint8Array(part.buffer, part.byteOffset, part.byteLength),
  );
  const joined = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    joined.set(part, at);
    at += part.length;
  }
  return joined.buffer;
}

export const library = new Library(manifest, catalogue, places(), async (number) =>
  packed(number === 0 ? TEXTS.slice(0, 2).join("\u001e") : TEXTS[2]),
);
