import type { Language, Measures } from "../engine/types";
import { filled, texts } from "../i18n";

interface Props {
  language: Language;
  measures: Measures | null;
}

export function About({ language, measures }: Props) {
  const t = texts[language];
  if (!measures) return null;
  const { quotes, scenes, bytes } = measures;
  const values = {
    size: Math.round(bytes / 1_000_000),
    found: Math.round(quotes.found * quotes.count),
    count: quotes.count,
    refused: Math.round(quotes.refused * quotes.strangers),
    strangers: quotes.strangers,
    scenes: Math.round(scenes * 100),
  };
  return (
    <div className="about">
      <section>
        <h2>{t.aboutTitle}</h2>
        <dl className="about-steps">
          {t.about.map(([title, text]) => (
            <div key={title}>
              <dt>{title}</dt>
              <dd>{filled(text, values)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h2>{t.skillsTitle}</h2>
        <div className="about-skills">
          {t.skills.map(({ title, items }) => (
            <div key={title}>
              <h3>{title}</h3>
              <ul>
                {items.map((item) => (
                  <li key={item}>{filled(item, values)}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
