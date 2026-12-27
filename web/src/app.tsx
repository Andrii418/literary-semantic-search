import { useEffect, useState, type KeyboardEvent } from "react";
import { MODES, useAddress } from "./address";
import { About } from "./components/about";
import { Check } from "./components/check";
import { Essay } from "./components/essay";
import { Look, Quill } from "./components/icons";
import { Scene } from "./components/scene";
import { Search } from "./components/search";
import { useCatalogue, useFirstVisit, useManifest, useProgress } from "./hooks";
import { filled, grouped, texts } from "./i18n";
import { startingLanguage, startingLook, remember } from "./settings";

const SOURCE = "https://github.com/Andrii418/literary-semantic-search";
const PORTRAITS = `${SOURCE}/blob/main/licences/portraits.md`;
const LIBRARY = "https://wolnelektury.pl/";

export function App() {
  const [language, setLanguage] = useState(startingLanguage);
  const [look, setLook] = useState(startingLook);
  const [{ mode, places }, go] = useAddress();
  const progress = useProgress();
  const catalogue = useCatalogue();
  const manifest = useManifest();
  const firstVisit = useFirstVisit();
  const t = texts[language];

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.title;
  }, [language, t]);

  useEffect(() => {
    document.documentElement.dataset.look = look;
  }, [look]);

  const changeLook = () => {
    const next = look === "dark" ? "light" : "dark";
    setLook(next);
    remember("look", next);
  };

  const moveTab = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = MODES[(MODES.indexOf(mode) + step + MODES.length) % MODES.length];
    go(next, places[next]);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const bytes = manifest && Object.values(manifest.files).reduce((sum, file) => sum + file.bytes, 0);
  const size = bytes && Math.round(bytes / 1_000_000);
  const note = size && firstVisit && progress.total === 0 ? filled(t.firstTime, { size }) : undefined;
  const shared = { language, catalogue, progress };
  const panels = {
    search: (
      <Search {...shared} place={places.search} note={note} onGo={(place) => go("search", place)} />
    ),
    check: <Check {...shared} place={places.check} onGo={(place) => go("check", place)} />,
    essay: <Essay {...shared} />,
  };

  return (
    <>
      <header className="top">
        <a className="brand" href={import.meta.env.BASE_URL}>
          <Quill />
          Quilldex
        </a>
        <div className="top-tools">
          <div role="group" aria-label={t.language} className="languages">
            {(["pl", "en"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === language}
                onClick={() => {
                  setLanguage(value);
                  remember("language", value);
                }}
              >
                {value.toUpperCase()}
              </button>
            ))}
          </div>
          <button type="button" className="look" aria-label={t.look} title={t.look} onClick={changeLook}>
            <Look />
          </button>
        </div>
      </header>
      <main>
        <div className="intro">
          <div>
            <h1>{t.headline}</h1>
            <p>
              {filled(t.lead, {
                passages: manifest ? grouped(manifest.passages, language) : "…",
                works: manifest ? grouped(manifest.works, language) : "…",
              })}
            </p>
          </div>
          <Scene />
        </div>
        <div className="tabs" role="tablist" onKeyDown={moveTab}>
          {MODES.map((value) => (
            <button
              key={value}
              id={`tab-${value}`}
              type="button"
              role="tab"
              aria-selected={value === mode}
              aria-controls={`panel-${value}`}
              tabIndex={value === mode ? 0 : -1}
              onClick={() => go(value, places[value])}
            >
              <span>{t.modes[value]}</span>
            </button>
          ))}
        </div>
        {MODES.map((value) => (
          <div
            key={value}
            id={`panel-${value}`}
            role="tabpanel"
            aria-labelledby={`tab-${value}`}
            hidden={value !== mode}
          >
            {panels[value]}
          </div>
        ))}
        <About language={language} size={size} />
      </main>
      <footer>
        <p>
          {t.source}{" "}
          <a href={LIBRARY} target="_blank" rel="noreferrer">
            Wolne Lektury
          </a>
          . {t.licences} {t.portraits}{" "}
          <a href={PORTRAITS} target="_blank" rel="noreferrer">
            Wikimedia Commons
          </a>
          .
        </p>
        <a href={SOURCE} target="_blank" rel="noreferrer">
          {t.code}
        </a>
      </footer>
    </>
  );
}
