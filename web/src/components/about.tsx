import type { Language } from "../engine/types";
import { filled, texts } from "../i18n";

interface Props {
  language: Language;
  size: number | null;
}

export function About({ language, size }: Props) {
  const t = texts[language];
  return (
    <section className="about">
      <h2>{t.aboutTitle}</h2>
      <dl>
        {t.about.map(([title, text]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{filled(text, { size: size ?? "…" })}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
