import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { matching, type Option } from "../options";

interface Props {
  label: string;
  placeholder: string;
  empty: string;
  options: Option[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}

const SHOWN = 60;

export function Picker({ label, placeholder, empty, options, value, onChange }: Props) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const chosen = options.find((option) => option.value === value);
  const open = typed !== null;

  const shown = useMemo(() => (typed === null ? [] : matching(options, typed, SHOWN)), [options, typed]);

  const choose = (option: Option | undefined) => {
    onChange(option?.value);
    setTyped(null);
  };

  const move = (step: number) => {
    const next = Math.max(0, Math.min(shown.length - 1, active + step));
    setActive(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };

  const press = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setTyped("");
        setActive(0);
      } else move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (shown[active]) choose(shown[active]);
    } else if (event.key === "Escape" && open) {
      event.stopPropagation();
      setTyped(null);
    }
  };

  return (
    <div className="picker">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        role="combobox"
        autoComplete="off"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
        placeholder={placeholder}
        value={typed ?? chosen?.label ?? ""}
        onFocus={() => {
          setTyped("");
          setActive(0);
        }}
        onBlur={() => setTyped(null)}
        onChange={(event) => {
          setTyped(event.target.value);
          setActive(0);
        }}
        onKeyDown={press}
      />
      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} ref={list}>
          {shown.map((option, place) => (
            <li
              key={option.value}
              id={`${id}-${place}`}
              role="option"
              aria-selected={place === active}
              onMouseDown={(event) => {
                event.preventDefault();
                choose(option);
                (document.activeElement as HTMLElement | null)?.blur();
              }}
              onMouseEnter={() => setActive(place)}
            >
              <span>{option.label}</span>
              {option.hint && <small>{option.hint}</small>}
            </li>
          ))}
          {shown.length === 0 && <li className="picker-empty">{empty}</li>}
        </ul>
      )}
    </div>
  );
}
