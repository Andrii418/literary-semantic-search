import { useCallback, useEffect, useState } from "react";
import type { Place } from "../address";
import * as engine from "../engine/client";
import type { Entry, Example, Filter } from "../engine/types";
import { markSentences, toEntry, workOf } from "../entries";
import { useData, useTask } from "../hooks";
import { filled, grouped, seconds, texts } from "../i18n";
import { Ask, bringUp } from "./ask";
import { Chips } from "./chips";
import { EntryView } from "./entry";
import { Filters } from "./filters";
import { Back } from "./icons";
import { type Motif, Motifs } from "./motifs";
import type { PanelProps } from "./panel";
import { Sheet } from "./sheet";
import { Shelf } from "./shelf";
import { Status } from "./status";

const STEP = 10;
const MOST = 50;
const SHOWN = 2;

interface Listed {
  entries: Entry[];
  searched: number;
}

interface Props extends PanelProps {
  place: Place;
  note: string | undefined;
  onGo: (place: Place) => void;
}

export function Search({ language, catalogue, progress, place, note, onGo }: Props) {
  const t = texts[language];
  const { asked, like } = place;
  const query = like ?? asked;
  const [text, setText] = useState(asked);
  const [filter, setFilter] = useState<Filter>({});
  const [limit, setLimit] = useState(STEP);
  const [example, setExample] = useState(0);
  const examples = useData<Example[]>("examples.json") ?? [];
  const { work, start, reset } = useTask<Listed>();

  useEffect(() => {
    setText(asked);
    setLimit(STEP);
    if (query === "") reset();
  }, [asked, query, reset]);

  const run = useCallback(() => {
    if (query === "" || !catalogue) return;
    const find = async () => {
      const { result, time } =
        typeof query === "string"
          ? await engine.search(query, filter, limit)
          : await engine.similar(query, filter, limit);
      const entries = result.found.map((found) => toEntry(found, catalogue, query));
      return { result: { entries, searched: result.searched }, time };
    };
    void start(find, ({ entries, searched }, show) =>
      markSentences(query, entries, engine.highlight, (better) => show({ entries: better, searched })),
    );
  }, [query, filter, limit, catalogue, start]);

  useEffect(run, [run]);

  const words = text.trim() || examples[example]?.[language] || "";

  const changeFilter = (next: Filter) => {
    setFilter(next);
    setLimit(STEP);
    if (query === "") onGo({ asked: words, like: null });
  };

  const browse = (next: Filter, asked: string) => {
    setFilter(next);
    setLimit(STEP);
    onGo({ asked, like: null });
    bringUp("thought");
  };

  const chooseBook = (book: string) => browse(book === filter.book ? {} : { book }, words);

  const chooseMotif = (motif: Motif) => {
    const theme = catalogue?.themes.findIndex(({ pl }) => pl === motif.pl);
    browse({ school: filter.school, theme }, motif[language].toLocaleLowerCase(language));
  };

  const showExample = (number: number) => {
    setExample(number);
    setFilter({});
    onGo({ asked: "", like: null });
    setText(examples[number][language]);
    bringUp("thought");
  };

  const shown = query === "" ? examples[example] : undefined;
  const entries = shown?.entries.slice(0, SHOWN) ?? work.result?.entries ?? [];
  const waiting = query !== "" && (work.state === "busy" || work.state === "idle");
  const done = query !== "" && work.state === "done";
  const similarTo = like !== null && catalogue ? workOf(like, catalogue) : null;

  return (
    <>
      <Sheet language={language}>
        <Ask
          id="thought"
          label={t.searchLabel}
          hint={t.searchHint}
          button={t.searchButton}
          clear={t.clear}
          value={text}
          busy={waiting}
          note={note}
          onChange={setText}
          onSend={() => onGo({ asked: text.trim(), like: null })}
        />
        <Chips
          title={t.examples}
          items={examples.map((item) => item[language])}
          chosen={shown ? example : examples.findIndex((item) => item[language] === query)}
          onChoose={showExample}
        />
        <Motifs
          language={language}
          chosen={filter.theme === undefined ? undefined : catalogue?.themes[filter.theme].pl}
          onChoose={chooseMotif}
        />
        {catalogue && <Filters catalogue={catalogue} language={language} filter={filter} onChange={changeFilter} />}
        <section className="results" aria-busy={waiting}>
          <div className="results-head">
            <h2>
              {shown
                ? `${t.exampleShown}: ${shown[language]}`
                : similarTo
                  ? filled(t.similarTo, { title: similarTo.title })
                  : query !== "" && t.results}
            </h2>
            {like !== null ? (
              <button type="button" className="plain" onClick={() => onGo({ asked, like: null })}>
                <Back />
                {t.back}
              </button>
            ) : (
              done &&
              work.result && (
                <p>
                  {filled(t.time, {
                    passages: grouped(work.result.searched, language),
                    time: seconds(work.time, language),
                  })}
                </p>
              )
            )}
          </div>
          {(waiting || work.state === "failed") && query !== "" && (
            <Status language={language} progress={progress} failed={work.state === "failed"} onRetry={run} />
          )}
          {done && entries.length === 0 && <p className="nothing">{t.none}</p>}
          <div className={waiting ? "entries faded" : "entries"}>
            {entries.map((entry) => (
              <EntryView
                key={entry.passage}
                entry={entry}
                language={language}
                onTheme={catalogue ? (theme) => changeFilter({ ...filter, theme }) : undefined}
                onSimilar={
                  catalogue
                    ? (passage) => {
                        onGo({ asked: asked || (shown?.[language] ?? ""), like: passage });
                        bringUp("thought");
                      }
                    : undefined
                }
              />
            ))}
          </div>
          {done && entries.length >= limit && limit < MOST && (
            <button type="button" className="second more" onClick={() => setLimit(limit + STEP)}>
              {t.more}
            </button>
          )}
        </section>
      </Sheet>
      <Shelf language={language} chosen={filter.book} onChoose={chooseBook} />
    </>
  );
}
