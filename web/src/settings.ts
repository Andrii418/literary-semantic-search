import type { Language } from "./engine/types";

export type Look = "light" | "dark";

const PREFIX = "quilldex-";

function remembered<Value extends string>(name: string, allowed: readonly Value[]): Value | undefined {
  try {
    return allowed.find((value) => value === localStorage.getItem(PREFIX + name));
  } catch {
    return undefined;
  }
}

export function remember(name: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + name, value);
  } catch {
    return;
  }
}

export const startingLanguage = (): Language =>
  remembered("language", ["pl", "en"]) ?? (navigator.language.startsWith("pl") ? "pl" : "en");

export const startingLook = (): Look =>
  remembered("look", ["light", "dark"]) ??
  (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
