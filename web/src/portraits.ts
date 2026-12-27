import { plain } from "./options";

const files = import.meta.glob<string>("./portraits/*.webp", {
  eager: true,
  import: "default",
  query: "?url&no-inline",
});
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1, -".webp".length);

export const portraits = new Map(Object.entries(files).map(([path, address]) => [nameOf(path), address]));

export const firstOf = (authors: string) => authors.split(", ")[0];

export const portraitOf = (authors: string) => portraits.get(plain(firstOf(authors)).replaceAll(" ", "-"));

export function initialsOf(authors: string): string {
  const letters = firstOf(authors)
    .split(/[\s-]+/)
    .map((word) => word.replace(/^[^\p{L}]+/u, "").charAt(0))
    .filter((letter) => /\p{Lu}/u.test(letter));
  return letters.length > 1 ? letters[0] + letters[letters.length - 1] : (letters[0] ?? "");
}
