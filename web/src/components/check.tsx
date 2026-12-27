import { useCallback, useEffect, useState } from "react";
import type { Place } from "../address";
import * as engine from "../engine/client";
import type { Catalogue, Checked, Language, MarkedWord } from "../engine/types";
import { markOf, toEntry } from "../entries";
import { useTask } from "../hooks";
import { filled, grouped, texts } from "../i18n";
import { Ask, bringUp } from "./ask";
import { Chips } from "./chips";
import { EntryView } from "./entry";
import { Sign } from "./icons";
import type { PanelProps } from "./panel";
import { Sheet } from "./sheet";
import { Status } from "./status";

interface Props extends PanelProps {
  place: Place;
  onGo: (place: Place) => void;
}

function Words({ words }: { words: MarkedWord[] }) {
  return (
    <p>
      {words.map(({ text, state }, place) =>
        state === "outside" ? (
          text
        ) : (
          <span key={place} className={state === "same" ? "word-same" : "word-other"}>
            {text}
          </span>
        ),
      )}
    </p>
  );
}

function Verdict({ result, language, catalogue }: { result: Checked; language: Language; catalogue: Catalogue }) {
  const t = texts[language];
  const { verdict, source } = result;
  const mark = verdict === "partial" ? null : markOf(result.book);
  return (
    <>
      <div className={`verdict verdict-${verdict}`} role="status">
        <Sign verdict={verdict} />
        <div>
          <h2>{t.verdicts[verdict]}</h2>
          <p>
            {filled(t.verdictNotes[verdict], {
              chain: result.chain,
              works: grouped(catalogue.works.length, language),
            })}
          </p>
        </div>
      </div>
      {source ? (
        <EntryView entry={{ ...toEntry(source, catalogue), mark }} language={language}>
          {verdict !== "exact" && (
            <div className="compared">
              <h4>{t.yourVersion}</h4>
              <blockquote lang="pl">
                <Words words={result.quote} />
              </blockquote>
              <h4>{t.bookVersion}</h4>
            </div>
          )}
          <blockquote lang="pl">
            <Words words={result.book} />
          </blockquote>
        </EntryView>
      ) : (
        <>
          <div className="results-head">
            <h2>{t.nearest}</h2>
          </div>
          {result.nearest.map((found) => (
            <EntryView key={found.passage} entry={toEntry(found, catalogue)} language={language} />
          ))}
        </>
      )}
    </>
  );
}

export function Check({ language, catalogue, progress, place, onGo }: Props) {
  const t = texts[language];
  const { asked } = place;
  const [text, setText] = useState(asked);
  const { work, start, reset } = useTask<Checked>();

  const run = useCallback(() => {
    if (asked) void start(() => engine.check(asked));
    else reset();
  }, [asked, start, reset]);

  useEffect(() => {
    setText(asked);
    run();
  }, [asked, run]);

  const waiting = work.state === "busy";
  return (
    <Sheet language={language}>
      <Ask
        id="quote"
        label={t.checkLabel}
        hint={t.checkHint}
        button={t.checkButton}
        clear={t.clear}
        value={text}
        busy={waiting}
        note={t.checkNote}
        onChange={setText}
        onSend={() => onGo({ asked: text.trim(), like: null })}
      />
      <Chips
        title={t.examples}
        items={t.checkExamples}
        chosen={t.checkExamples.indexOf(asked)}
        onChoose={(number) => {
          onGo({ asked: t.checkExamples[number], like: null });
          bringUp("quote");
        }}
      />
      <section className="results" aria-busy={waiting}>
        {(waiting || work.state === "failed") && (
          <Status language={language} progress={progress} failed={work.state === "failed"} onRetry={run} />
        )}
        {work.result && catalogue && (
          <div className={waiting ? "entries faded" : "entries"}>
            <Verdict result={work.result} language={language} catalogue={catalogue} />
          </div>
        )}
      </section>
    </Sheet>
  );
}
