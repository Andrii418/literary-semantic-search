import { useEffect, useRef, useState, type ReactNode } from "react";
import * as engine from "../engine/client";
import type { Entry, Language } from "../engine/types";
import { epochName, licenceOf, texts } from "../i18n";
import { Copy, Done } from "./icons";
import { Maker } from "./maker";
import { Portrait } from "./portrait";

interface Props {
  entry: Entry;
  language: Language;
  onTheme?: (theme: number) => void;
  onSimilar?: (passage: number) => void;
  children?: ReactNode;
}

const bookAddress = (slug: string) => `https://wolnelektury.pl/katalog/lektura/${slug}/`;

const LONGEST = 80;
const spaced = (heading: string) => heading.replaceAll(" · ", "\u2002·\u2002");

function shortened(heading: string): string {
  if (heading.length <= LONGEST) return heading;
  return `${heading.slice(0, heading.lastIndexOf(" ", LONGEST)).replace(/[\s.,;:·]+$/, "")}…`;
}

function citation({ text, author, title, heading, slug }: Entry): string {
  const source = [author, title, heading].filter(Boolean).join(", ");
  return `„${text}”\n${source}. Wolne Lektury, ${bookAddress(slug)}`;
}

function Passage({ text, mark }: Pick<Entry, "text" | "mark">) {
  if (!mark) return <p>{text}</p>;
  const sentence = text.slice(mark.start, mark.end).trimEnd();
  return (
    <p>
      {text.slice(0, mark.start)}
      <mark>{sentence}</mark>
      {text.slice(mark.start + sentence.length)}
    </p>
  );
}

function Around({ texts: parts }: { texts: string[] }) {
  return parts.map((part, place) => (
    <p className="entry-around" key={place}>
      {part}
    </p>
  ));
}

export function EntryView({ entry, language, onTheme, onSimilar, children }: Props) {
  const t = texts[language];
  const licence = licenceOf(entry.licence, language);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [around, setAround] = useState<{ before: string[]; after: string[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [making, setMaking] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    const result = await navigator.clipboard.writeText(citation(entry)).then(
      () => "yes" as const,
      () => "no" as const,
    );
    setCopied(result);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 2200);
  };

  const toggleAround = async () => {
    setFailed(false);
    if (around) setAround(null);
    else await engine.context(entry.passage).then(setAround, () => setFailed(true));
  };

  return (
    <article className="entry">
      <header className="entry-source">
        <Portrait authors={entry.author} />
        <div>
          <p className="entry-author">{entry.author}</p>
          <h3>
            <a href={bookAddress(entry.slug)} target="_blank" rel="noreferrer" title={t.open}>
              {entry.title}
            </a>
          </h3>
          {entry.heading && (
            <p className="entry-heading" title={entry.heading}>
              {spaced(shortened(entry.heading))}
            </p>
          )}
          {entry.epoch && <p className="entry-epoch">{epochName(entry.epoch, language)}</p>}
          <p className="entry-licence">
            {licence.address ? (
              <a href={licence.address} target="_blank" rel="noreferrer license">
                {licence.name}
              </a>
            ) : (
              licence.name
            )}
          </p>
        </div>
      </header>
      <div className="entry-body">
        {children ?? (
          <blockquote lang="pl">
            {around && <Around texts={around.before} />}
            <Passage text={entry.text} mark={entry.mark} />
            {around && <Around texts={around.after} />}
          </blockquote>
        )}
        {entry.themes.length > 0 && (
          <div className="entry-themes">
            <span>{t.motifs}</span>
            <ul>
              {entry.themes.slice(0, 6).map((theme) => (
                <li key={theme.id}>
                  {onTheme ? (
                    <button type="button" onClick={() => onTheme(theme.id)}>
                      {theme[language]}
                    </button>
                  ) : (
                    theme[language]
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="entry-actions">
          <button type="button" className="second" onClick={copy}>
            {copied === "yes" ? <Done /> : <Copy />}
            <span aria-live="polite">{copied === "yes" ? t.copied : copied === "no" ? t.copyFailed : t.copy}</span>
          </button>
          <button type="button" className="plain" aria-haspopup="dialog" onClick={() => setMaking(true)}>
            {t.maker}
          </button>
          {!children && (
            <button type="button" className="plain" onClick={toggleAround} aria-expanded={Boolean(around)}>
              {around ? t.hideAround : t.around}
            </button>
          )}
          {onSimilar && (
            <button type="button" className="plain" onClick={() => onSimilar(entry.passage)}>
              {t.similar}
            </button>
          )}
          {t.translate && (
            <a
              className="plain"
              href={`https://translate.google.com/?sl=pl&tl=en&text=${encodeURIComponent(entry.text)}`}
              target="_blank"
              rel="noreferrer"
            >
              {t.translate}
            </a>
          )}
        </div>
        {failed && (
          <p className="problem" role="alert">
            {t.failed}
          </p>
        )}
        {making && <Maker entry={entry} language={language} onClose={() => setMaking(false)} />}
      </div>
    </article>
  );
}
