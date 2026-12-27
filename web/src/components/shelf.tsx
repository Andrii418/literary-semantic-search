import type { Language } from "../engine/types";
import { texts } from "../i18n";
import { covers } from "./covers";

interface Props {
  language: Language;
  chosen: string | undefined;
  onChoose: (book: string) => void;
}

export function Shelf({ language, chosen, onChoose }: Props) {
  const t = texts[language];
  return (
    <section className="shelf">
      <h2>{t.shelf}</h2>
      <p>{t.shelfNote}</p>
      <ul>
        {covers.map(({ book, title, paper, ink, art }) => (
          <li key={book}>
            <button
              type="button"
              className="cover"
              style={{ background: `var(--art-${paper})`, color: `var(--art-${ink})` }}
              aria-pressed={book === chosen}
              onClick={() => onChoose(book)}
            >
              <svg viewBox="0 0 128 190" aria-hidden="true">
                {art}
              </svg>
              <span className="cover-author">{book.slice(0, book.indexOf(":")).split(" ").at(-1)}</span>
              <span className="cover-title">{title[language]}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
