import { useCallback, useEffect, useState } from "react";
import * as engine from "../engine/client";
import type { Entry, Filter } from "../engine/types";
import { markSentences, toEntry } from "../entries";
import { useTask } from "../hooks";
import { texts } from "../i18n";
import { Ask, bringUp } from "./ask";
import { Chips } from "./chips";
import { EntryView } from "./entry";
import { Filters } from "./filters";
import type { PanelProps } from "./panel";
import { Sheet } from "./sheet";
import { Status } from "./status";

const LIMIT = 8;

interface Picked {
  themes: number[];
  entries: Entry[];
}

export function Essay({ language, catalogue, progress }: PanelProps) {
  const t = texts[language];
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [filter, setFilter] = useState<Filter>({ school: true });
  const { work, start } = useTask<Picked>();

  const run = useCallback(() => {
    if (!asked || !catalogue) return;
    const find = async () => {
      const { result, time } = await engine.essay(asked, filter, LIMIT);
      const entries = result.found.map((found) => toEntry(found, catalogue, asked));
      return { result: { themes: result.themes, entries }, time };
    };
    void start(find, ({ themes, entries }, show) =>
      markSentences(asked, entries, engine.highlight, (better) => show({ themes, entries: better })),
    );
  }, [asked, filter, catalogue, start]);

  useEffect(run, [run]);

  const waiting = work.state === "busy";
  const { themes, entries } = work.result ?? { themes: [], entries: [] };
  const chooseTheme = (theme: number) =>
    setFilter({ ...filter, theme: filter.theme === theme ? undefined : theme });
  return (
    <Sheet language={language}>
      <Ask
        id="paragraph"
        tall
        label={t.essayLabel}
        hint={t.essayHint}
        button={t.essayButton}
        clear={t.clear}
        value={text}
        busy={waiting}
        note={t.essayNote}
        onChange={setText}
        onSend={() => setAsked(text.trim())}
      />
      <Chips
        title={t.examples}
        items={t.essayExamples.map(([name]) => name)}
        chosen={t.essayExamples.findIndex(([, example]) => example === asked)}
        onChoose={(number) => {
          setText(t.essayExamples[number][1]);
          setAsked(t.essayExamples[number][1]);
          bringUp("paragraph");
        }}
      />
      {catalogue && <Filters catalogue={catalogue} language={language} filter={filter} onChange={setFilter} />}
      <section className="results" aria-busy={waiting}>
        {(waiting || work.state === "failed") && (
          <Status language={language} progress={progress} failed={work.state === "failed"} onRetry={run} />
        )}
        {work.result && catalogue && (
          <>
            <div className="results-head">
              <h2>{t.essayResults}</h2>
            </div>
            <Chips
              title={t.essayMotifs}
              items={themes.map((theme) => catalogue.themes[theme][language])}
              chosen={filter.theme === undefined ? -1 : themes.indexOf(filter.theme)}
              onChoose={(number) => chooseTheme(themes[number])}
            />
            {work.state === "done" && entries.length === 0 && <p className="nothing">{t.none}</p>}
            <div className={waiting ? "entries faded" : "entries"}>
              {entries.map((entry) => (
                <EntryView key={entry.passage} entry={entry} language={language} onTheme={chooseTheme} />
              ))}
            </div>
          </>
        )}
      </section>
    </Sheet>
  );
}
