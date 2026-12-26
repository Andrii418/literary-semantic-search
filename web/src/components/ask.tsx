import { useEffect, useLayoutEffect, useRef, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { warmUp } from "../hooks";
import { Cross } from "./icons";

interface Props {
  id: string;
  label: string;
  hint: string;
  button: string;
  clear: string;
  value: string;
  tall?: boolean;
  busy: boolean;
  note?: ReactNode;
  onChange: (value: string) => void;
  onSend: () => void;
}

export function bringUp(id: string): void {
  const form = document.getElementById(id)?.closest("form");
  const place = form?.getBoundingClientRect();
  if (place && (place.top < 0 || place.bottom > window.innerHeight / 2)) form?.scrollIntoView();
}

function fit(field: HTMLTextAreaElement): void {
  if (!field.clientWidth) return;
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight}px`;
}

export function Ask({ id, label, hint, button, clear, value, tall = false, busy, note, onChange, onSend }: Props) {
  const field = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    if (field.current) fit(field.current);
  }, [value]);

  useEffect(() => {
    const element = field.current;
    if (!element) return;
    let width = 0;
    const watch = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      fit(element);
    });
    watch.observe(element);
    void document.fonts.ready.then(() => fit(element));
    return () => watch.disconnect();
  }, []);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!value.trim()) {
      field.current?.focus();
      return;
    }
    if (window.matchMedia("(pointer: coarse)").matches) field.current?.blur();
    onSend();
    bringUp(id);
  };

  const press = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey && (!tall || event.ctrlKey || event.metaKey)) send(event);
  };

  const empty = () => {
    onChange("");
    field.current?.focus();
  };

  return (
    <form className={tall ? "ask ask-tall" : "ask"} onSubmit={send}>
      <label htmlFor={id}>{label}</label>
      <div className="ask-line">
        <div className="ask-field">
          <textarea
            id={id}
            ref={field}
            rows={tall ? 3 : 1}
            maxLength={3000}
            placeholder={hint}
            value={value}
            enterKeyHint={tall ? "enter" : "search"}
            onChange={(event) => {
              warmUp();
              onChange(event.target.value);
            }}
            onKeyDown={press}
          />
          {value && (
            <button type="button" className="ask-clear" aria-label={clear} title={clear} onClick={empty}>
              <Cross />
            </button>
          )}
        </div>
        <button type="submit" className="main" aria-disabled={busy}>
          {button}
        </button>
      </div>
      {note && <p className="ask-note">{note}</p>}
    </form>
  );
}
