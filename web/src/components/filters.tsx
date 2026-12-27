import { useId, useMemo, useState } from "react";
import { EPOCHS } from "../engine/epochs";
import type { Catalogue, Filter, Language } from "../engine/types";
import { epochName, filled, texts } from "../i18n";
import { Cross, Sliders } from "./icons";
import { Picker } from "./picker";

interface Props {
  catalogue: Catalogue;
  language: Language;
  filter: Filter;
  onChange: (filter: Filter) => void;
}

export function Filters({ catalogue, language, filter, onChange }: Props) {
  const t = texts[language];
  const id = useId();
  const [open, setOpen] = useState(false);
  const authors = useMemo(() => {
    const counts = new Map<string, number>();
    for (const work of catalogue.works) {
      for (const author of work.authors) counts.set(author, (counts.get(author) ?? 0) + work.passages);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([author]) => ({ value: author, label: author }));
  }, [catalogue]);
  const works = useMemo(
    () =>
      catalogue.works
        .map((work, number) => ({ work, number }))
        .filter(({ work }) => !filter.author || work.authors.includes(filter.author))
        .sort((a, b) => b.work.passages - a.work.passages)
        .map(({ work, number }) => ({
          value: String(number),
          label: work.title,
          hint: work.authors.join(", "),
        })),
    [catalogue, filter.author],
  );
  const motifs = useMemo(
    () =>
      catalogue.themes
        .map((theme, number) => ({ value: String(number), label: theme[language] }))
        .sort((a, b) => a.label.localeCompare(b.label, language)),
    [catalogue, language],
  );
  const number = (value: string | undefined) => (value === undefined ? undefined : Number(value));
  const chosen: { key: keyof Filter; name: string }[] = [];
  if (filter.author) chosen.push({ key: "author", name: filter.author });
  if (filter.book) chosen.push({ key: "book", name: filter.book.slice(filter.book.indexOf(": ") + 2) });
  if (filter.work !== undefined) chosen.push({ key: "work", name: catalogue.works[filter.work].title });
  if (filter.theme !== undefined) chosen.push({ key: "theme", name: catalogue.themes[filter.theme][language] });
  if (filter.epoch) chosen.push({ key: "epoch", name: epochName(filter.epoch, language) });

  return (
    <div className="filters">
      <div className="filters-bar">
        <button
          type="button"
          className="second"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
        >
          <Sliders />
          {t.filters}
        </button>
        <label className="switch">
          <input
            type="checkbox"
            checked={Boolean(filter.school)}
            onChange={(event) => onChange({ ...filter, school: event.target.checked || undefined })}
          />
          <span>{t.school}</span>
        </label>
        {chosen.map(({ key, name }) => (
          <button
            key={key}
            type="button"
            className="chosen"
            aria-label={filled(t.remove, { name })}
            onClick={() => onChange({ ...filter, [key]: undefined })}
          >
            <span>{name}</span>
            <Cross />
          </button>
        ))}
        {chosen.length > 1 && (
          <button type="button" className="plain" onClick={() => onChange({ school: filter.school })}>
            {t.clearFilters}
          </button>
        )}
      </div>
      <div id={id} className="filters-fields" hidden={!open}>
        <Picker
          label={t.author}
          placeholder={t.any}
          empty={t.noOptions}
          options={authors}
          value={filter.author}
          onChange={(author) => onChange({ ...filter, author, book: undefined, work: undefined })}
        />
        <Picker
          label={t.work}
          placeholder={t.any}
          empty={t.noOptions}
          options={works}
          value={filter.work === undefined ? undefined : String(filter.work)}
          onChange={(work) => onChange({ ...filter, book: undefined, work: number(work) })}
        />
        <Picker
          label={t.motif}
          placeholder={t.any}
          empty={t.noOptions}
          options={motifs}
          value={filter.theme === undefined ? undefined : String(filter.theme)}
          onChange={(theme) => onChange({ ...filter, theme: number(theme) })}
        />
        <label className="filters-epoch">
          <span>{t.epoch}</span>
          <select
            value={filter.epoch ?? ""}
            onChange={(event) => onChange({ ...filter, epoch: event.target.value || undefined })}
          >
            <option value="">{t.anyEpoch}</option>
            {EPOCHS.map((name) => (
              <option key={name} value={name}>
                {epochName(name, language)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
