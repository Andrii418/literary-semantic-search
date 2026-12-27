import type { ReactNode } from "react";
import type { Language } from "../engine/types";
import { texts } from "../i18n";

export function Sheet({ language, children }: { language: Language; children: ReactNode }) {
  return (
    <div className="sheet">
      {children}
      <p className="private">{texts[language].private}</p>
    </div>
  );
}
