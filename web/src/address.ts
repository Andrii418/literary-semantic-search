import { useCallback, useEffect, useState } from "react";

export const MODES = ["search", "check", "essay"] as const;
export type Mode = (typeof MODES)[number];

export interface Place {
  asked: string;
  like: number | null;
}

export interface Address {
  mode: Mode;
  places: Record<Mode, Place>;
}

export const EMPTY: Place = { asked: "", like: null };

export function readAddress(hash: string): { mode: Mode; place: Place } {
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  const mode = MODES.find((name) => name === values.get("mode")) ?? "search";
  const like = values.get("like") ?? "";
  return {
    mode,
    place: { asked: (values.get("q") ?? "").trim(), like: /^\d{1,7}$/.test(like) ? Number(like) : null },
  };
}

export function writeAddress(mode: Mode, { asked, like }: Place): string {
  const values = new URLSearchParams();
  if (mode !== "search") values.set("mode", mode);
  if (asked) values.set("q", asked);
  if (like !== null) values.set("like", String(like));
  return values.size ? `#${values}` : "";
}

export function useAddress(): [Address, (mode: Mode, place: Place) => void] {
  const [address, setAddress] = useState<Address>(() => {
    const { mode, place } = readAddress(window.location.hash);
    return { mode, places: { search: EMPTY, check: EMPTY, essay: EMPTY, [mode]: place } };
  });

  const show = useCallback((mode: Mode, place: Place) => {
    setAddress(({ places }) => ({ mode, places: { ...places, [mode]: place } }));
  }, []);

  useEffect(() => {
    const follow = () => {
      const { mode, place } = readAddress(window.location.hash);
      show(mode, place);
    };
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, [show]);

  const go = useCallback(
    (mode: Mode, place: Place) => {
      const hash = writeAddress(mode, place);
      if (hash !== window.location.hash) {
        window.history.pushState(null, "", window.location.pathname + window.location.search + hash);
      }
      show(mode, place);
    },
    [show],
  );

  return [address, go];
}
