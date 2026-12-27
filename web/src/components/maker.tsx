import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { COLORS, type Color, type Design, drawCard, fileName, SHAPES, type Shape } from "../card";
import type { Entry, Language } from "../engine/types";
import { licenceOf, texts } from "../i18n";
import { portraitOf } from "../portraits";
import { Cross } from "./icons";

interface ChoiceProps<Value extends string> {
  title: string;
  options: { value: Value; label: string; sign?: ReactNode }[];
  chosen: Value;
  onChoose: (value: Value) => void;
}

function Choice<Value extends string>({ title, options, chosen, onChoose }: ChoiceProps<Value>) {
  const name = useId();
  return (
    <fieldset className={options[0].sign ? "choice choice-tiles" : "choice"}>
      <legend>{title}</legend>
      {options.map(({ value, label, sign }) => (
        <label key={value}>
          <input type="radio" name={name} checked={value === chosen} onChange={() => onChoose(value)} />
          {sign}
          {label}
        </label>
      ))}
    </fieldset>
  );
}

interface Props {
  entry: Entry;
  language: Language;
  onClose: () => void;
}

interface Picture {
  file: File;
  address: string;
}

const shapes = Object.keys(SHAPES) as Shape[];
const colors = Object.keys(COLORS) as Color[];
const signOf = (style: CSSProperties) => <span className="choice-sign" style={style} aria-hidden="true" />;
const touch = () => window.matchMedia("(pointer: coarse)").matches;

let latest: Design = { shape: "square", color: "navy", sentence: true };

async function pictureOf(entry: Entry, design: Design, licence: string): Promise<File> {
  const canvas = document.createElement("canvas");
  await drawCard(canvas, entry, design, portraitOf(entry.author), licence);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture is empty");
  return new File([blob], fileName(entry), { type: "image/png" });
}

export function Maker({ entry, language, onClose }: Props) {
  const t = texts[language];
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [design, setDesign] = useState(latest);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [failed, setFailed] = useState(false);
  const licence = entry.licence === "domena publiczna" ? "" : `Wolne Lektury, ${licenceOf(entry.licence, language).name}`;
  const shorter = entry.mark && entry.text.slice(entry.mark.start, entry.mark.end).trim() !== entry.text.trim();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    let address = "";
    let stopped = false;
    pictureOf(entry, design, licence).then(
      (file) => {
        if (stopped) return;
        address = URL.createObjectURL(file);
        setPicture({ file, address });
        setFailed(false);
      },
      () => stopped || setFailed(true),
    );
    return () => {
      stopped = true;
      if (address) URL.revokeObjectURL(address);
    };
  }, [entry, design, licence]);

  const change = (part: Partial<Design>) => {
    latest = { ...design, ...part };
    setDesign(latest);
    setCopied(null);
  };

  const copy = (file: File) =>
    navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]).then(
      () => setCopied("yes"),
      () => setCopied("no"),
    );

  const share = (file: File) => navigator.share({ files: [file] }).catch(() => undefined);

  return (
    <dialog
      ref={dialog}
      className="maker"
      aria-labelledby={title}
      onClose={onClose}
      onClick={({ target }) => target === dialog.current && dialog.current.close()}
    >
      <div className="maker-sheet">
        <h2 id={title}>{t.makerTitle}</h2>
        <button type="button" className="maker-close" aria-label={t.close} onClick={() => dialog.current?.close()}>
          <Cross />
        </button>
        <div className="maker-picture">
          {picture && <img src={picture.address} alt={`${entry.text} ${entry.author}, ${entry.title}`} />}
        </div>
        <div className="maker-tools">
          {shorter && (
            <Choice
              title={t.makerText}
              options={[
                { value: "sentence", label: t.makerSentence },
                { value: "passage", label: t.makerPassage },
              ]}
              chosen={design.sentence ? "sentence" : "passage"}
              onChoose={(value) => change({ sentence: value === "sentence" })}
            />
          )}
          <Choice
            title={t.makerShape}
            options={shapes.map((value) => ({
              value,
              label: t.makerShapes[value],
              sign: signOf({ aspectRatio: SHAPES[value].width / SHAPES[value].height }),
            }))}
            chosen={design.shape}
            onChoose={(shape) => change({ shape })}
          />
          <Choice
            title={t.makerColor}
            options={colors.map((value) => ({
              value,
              label: t.makerColors[value],
              sign: signOf({ background: COLORS[value].paper }),
            }))}
            chosen={design.color}
            onChoose={(color) => change({ color })}
          />
          {picture && (
            <div className="maker-actions">
              <a className="main" href={picture.address} download={picture.file.name}>
                {t.makerSave}
              </a>
              {touch() && navigator.canShare?.({ files: [picture.file] }) ? (
                <button type="button" className="second" onClick={() => share(picture.file)}>
                  {t.makerShare}
                </button>
              ) : (
                "ClipboardItem" in window && (
                  <button type="button" className="second" onClick={() => copy(picture.file)}>
                    <span aria-live="polite">
                      {copied === "yes" ? t.copied : copied === "no" ? t.copyFailed : t.makerCopy}
                    </span>
                  </button>
                )
              )}
            </div>
          )}
          {failed && (
            <p className="problem" role="alert">
              {t.makerFailed}
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
