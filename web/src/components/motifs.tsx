import type { Language, Theme } from "../engine/types";
import { texts } from "../i18n";

export interface Motif extends Theme {
  line: string;
  mark: string;
}

const round = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const motifs: Motif[] = [
  {
    pl: "Miłość",
    en: "Love",
    line: "M24 40C11 31 6 24 6 17a9.3 9.3 0 0 1 18-3.500A9.3 9.3 0 0 1 42 17c0 7-5 14-18 23Z",
    mark: "M24 40C11 31 6 24 6 17a9.3 9.3 0 0 1 18-3.500A9.3 9.3 0 0 1 42 17c0 7-5 14-18 23Z",
  },
  {
    pl: "Przyjaźń",
    en: "Friendship",
    line: `${round(17, 15, 6.5)}M5 41c0-11 5-16 12-16s12 5 12 16Z${round(33, 17, 5.5)}M33 41h10c0-10-4-15-10-15-2 0-4 .5-5.5 1.6`,
    mark: "M33 41h10c0-10-4-15-10-15-2 0-4 .5-5.5 1.6 1.4 3 2 7 2 13.400Z",
  },
  {
    pl: "Dom",
    en: "Home",
    line: "M5 23 24 8l19 15M10 20v21h28V20M20 41V29h8v12M33 14V8h4v9",
    mark: "M10 20 24 9l14 11v21H28V29h-8v12H10Z",
  },
  {
    pl: "Ojczyzna",
    en: "Homeland",
    line: "M12 43V6M12 8c8-4.5 14 3.5 26-1v18c-12 4.5-18-3.5-26 1M6 43h12",
    mark: "M12 17c8-4.5 14 3.5 26-1v9c-12 4.5-18-3.5-26 1Z",
  },
  {
    pl: "Wojna",
    en: "War",
    line: "M7 7l24 25M41 7 17 32M26 36.500l9.5-9.500M12.5 27l9.5 9.500M32 33l8 8M16 33l-8 8",
    mark: round(24, 24, 13),
  },
  {
    pl: "Wolność",
    en: "Freedom",
    line: "M4 15c9-3 16 0 20 8 3-8 9-13 20-13-5 3-7 7-8 12-2 8-8 12-15 11l-9 7 2-10C8 28 5 22 4 15ZM24 23c-1 4-4 7-10 7",
    mark: "M4 15c9-3 16 0 20 8 3-8 9-13 20-13-5 3-7 7-8 12-2 8-8 12-15 11l-9 7 2-10C8 28 5 22 4 15Z",
  },
  {
    pl: "Władza",
    en: "Power",
    line: `M9 34 5 14l11 8 8-14 8 14 11-8-4 20ZM9 41h30${round(24, 27, 1.6)}`,
    mark: "M9 34 5 14l11 8 8-14 8 14 11-8-4 20Z",
  },
  {
    pl: "Pieniądz",
    en: "Money",
    line: `${round(17, 17, 11)}${round(17, 17, 6)}M24 33c0-2.5 4-4 9-4s9 1.5 9 4-4 4-9 4-9-1.5-9-4v6c0 2.5 4 4 9 4s9-1.5 9-4v-6`,
    mark: round(17, 17, 11),
  },
  {
    pl: "Samotność",
    en: "Loneliness",
    line: `${round(15, 11, 5)}M8 38V26a7 7 0 0 1 14 0v12ZM3 38h42`,
    mark: "M8 38h14l20 6H25Z",
  },
  {
    pl: "Marzenie",
    en: "Daydream",
    line: "M29 5a13 13 0 1 0 13 17A11.5 11.5 0 0 1 29 5ZM11 43h20a6.5 6.5 0 0 0 .5-13 10 10 0 0 0-19-1.500A7.4 7.4 0 0 0 11 43ZM9 8v7M5.5 11.500h7",
    mark: "M29 5a13 13 0 1 0 13 17A11.5 11.5 0 0 1 29 5Z",
  },
  {
    pl: "Natura",
    en: "Nature",
    line: "M11 36C6 18 18 8 41 7c2 21-10 34-30 29ZM6 43c6-13 13-20 23-25",
    mark: "M11 36C6 18 18 8 41 7c2 21-10 34-30 29Z",
  },
  {
    pl: "Śmierć",
    en: "Death",
    line: `M24 5C13 5 7 12 7 20.500c0 6 3 9.5 7 11.500v9h20v-9c4-2 7-5.5 7-11.500C41 12 35 5 24 5Z${round(17, 21, 3.6)}${round(31, 21, 3.6)}M24 27l-2 4h4ZM20.5 41v-5M27.5 41v-5`,
    mark: "M24 5C13 5 7 12 7 20.500c0 6 3 9.5 7 11.500v9h20v-9c4-2 7-5.5 7-11.500C41 12 35 5 24 5Z",
  },
];

interface Props {
  language: Language;
  chosen: string | undefined;
  onChoose: (motif: Motif) => void;
}

export function Motifs({ language, chosen, onChoose }: Props) {
  const title = texts[language].motifRow;
  return (
    <div className="motifs">
      <h2>{title}</h2>
      <ul aria-label={title}>
        {motifs.map((motif) => (
          <li key={motif.pl}>
            <button type="button" aria-pressed={motif.pl === chosen} onClick={() => onChoose(motif)}>
              <svg viewBox="0 0 52 52" width="52" height="52" aria-hidden="true">
                <path className="motif-mark" d={motif.mark} transform="translate(5 5)" />
                <path className="motif-line" d={motif.line} transform="translate(1.5 1.5)" />
              </svg>
              {motif[language]}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
