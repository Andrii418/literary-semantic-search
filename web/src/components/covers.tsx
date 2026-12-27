import type { ReactNode } from "react";
import type { Language } from "../engine/types";

export interface Cover {
  book: string;
  title: Record<Language, string>;
  paper: string;
  ink: string;
  art: ReactNode;
}

const paint = (name: string) => `var(--art-${name})`;
const waves = (top: number, shift: number) =>
  `M${shift} ${top}q16-12 32 0t32 0 32 0 32 0 32 0V190H${shift}Z`;

const wall = [23, 18, 14, 9, 5, 2]
  .flatMap((half, row) =>
    Array.from({ length: 6 }, (_, place) => ({ row, left: place * 27 - (row % 2 ? 20 : 7) })).filter(
      ({ left }) => Math.abs(left + 12.5 - 66 - (row % 2 ? 4 : -3)) > half + 6,
    ),
  )
  .map(({ row, left }) => `M${left} ${102 + row * 15}h25v13h-25Z`)
  .join("");

const berries = [5, 4, 3, 2, 1].flatMap((count, row) =>
  Array.from({ length: count }, (_, place) => ({
    x: 64 + (place - (count - 1) / 2) * 12.5,
    y: 126 + row * 11,
    light: (place + row) % 2 === 0,
  })),
);

export const covers: Cover[] = [
  {
    book: "Adam Mickiewicz: Pan Tadeusz",
    title: { pl: "Pan Tadeusz", en: "Pan Tadeusz" },
    paper: "mustard",
    ink: "navy",
    art: (
      <>
        <path d="M31 152C44 74 98 84 111 121" fill="none" stroke={paint("red")} strokeWidth="2.6" />
        <path d="M12 118C18 162 66 190 114 126l-6-6C76 154 56 142 52 104Z" fill={paint("navy")} />
        <ellipse cx="32" cy="111" rx="21" ry="7" transform="rotate(-19.3 32 111)" fill={paint("paper")} />
        <path d="M31 157l29-28M71 163l5-25" stroke={paint("mustard")} strokeWidth="4" />
        <circle cx="112" cy="122" r="5" fill={paint("paper")} />
      </>
    ),
  },
  {
    book: "Bolesław Prus: Lalka",
    title: { pl: "Lalka", en: "The Doll" },
    paper: "sky",
    ink: "navy",
    art: (
      <>
        <path d="M54 122 36 144M74 122l18 22" stroke={paint("paper")} strokeWidth="6.5" strokeLinecap="round" />
        <path d="M58 168v16M70 168v16" stroke={paint("paper")} strokeWidth="6" />
        <path d="M54 184h9M66 184h9" stroke={paint("navy")} strokeWidth="5" strokeLinecap="round" />
        <path d="M57 116h14l22 56H35Z" fill={paint("red")} />
        <path d="M38 164h52l3 8H35Z" fill={paint("paper")} />
        <path d="M52 116h24l-12 11Z" fill={paint("paper")} />
        <path d="M64 78c-16 0-22 11-21 25 0 7-3 11-7 13h56c-4-2-7-6-7-13 1-14-5-25-21-25Z" fill={paint("navy")} />
        <circle cx="64" cy="103" r="15" fill={paint("paper")} />
        <path d="M48 101c1-11 8-17 16-17s15 6 16 17c-9-6-23-6-32 0Z" fill={paint("navy")} />
        <circle cx="58.5" cy="104" r="1.7" fill={paint("navy")} />
        <circle cx="69.5" cy="104" r="1.7" fill={paint("navy")} />
        <circle cx="55" cy="109" r="2.6" fill={paint("red")} opacity="0.55" />
        <circle cx="73" cy="109" r="2.6" fill={paint("red")} opacity="0.55" />
        <path d="M61 111q3 2.5 6 0" fill="none" stroke={paint("red")} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M93 146l8 10" stroke={paint("navy")} strokeWidth="1.4" />
        <path d="M99 154l12 3 3 16-14 4-7-13Z" fill={paint("yellow")} />
        <circle cx="101.5" cy="160" r="1.8" fill={paint("navy")} />
      </>
    ),
  },
  {
    book: "Henryk Sienkiewicz: Quo vadis",
    title: { pl: "Quo vadis", en: "Quo Vadis" },
    paper: "red",
    ink: "paper",
    art: (
      <>
        <path
          d="M14 126C38 94 84 96 114 149M14 126c24 32 70 30 100-23"
          fill="none"
          stroke={paint("paper")}
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <circle cx="35" cy="122" r="3.6" fill={paint("yellow")} />
        <path
          d="M18 166q8-6 16 0t16 0 16 0 16 0 16 0 14 0M34 178q8-6 16 0t16 0 16 0 14 0"
          fill="none"
          stroke={paint("mustard")}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </>
    ),
  },
  {
    book: "Adam Mickiewicz: Dziady",
    title: { pl: "Dziady", en: "Forefathers’ Eve" },
    paper: "ink",
    ink: "paper",
    art: (
      <>
        <circle cx="64" cy="124" r="44" fill={paint("blue")} opacity="0.28" />
        <circle cx="64" cy="124" r="32" fill={paint("blue")} opacity="0.5" />
        <circle cx="64" cy="124" r="20" fill={paint("blue")} />
        <path d="M54 146h20v44H54Z" fill={paint("paper")} />
        <path d="M54 146h20v18c0 4-5 4-5 0v-6c0-4-5-4-5 0v14c0 4-5 4-5 0v-16c0-3-5-3-5 0Z" fill={paint("sky")} />
        <path d="M64 146v-9" stroke={paint("ink")} strokeWidth="2.4" />
        <path d="M65 96c1 12 13 16 13 29a14 14 0 0 1-28 0c0-7 5-10 7-16 2 3 3 5 4 8 4-6 5-12 4-21Z" fill={paint("yellow")} />
        <path d="M64 119c4 5 6 7 6 11a6 6 0 0 1-12 0c0-4 3-6 6-11Z" fill={paint("red")} />
      </>
    ),
  },
  {
    book: "Stanisław Wyspiański: Wesele",
    title: { pl: "Wesele", en: "The Wedding" },
    paper: "green",
    ink: "paper",
    art: (
      <g transform="translate(7.7 23) scale(0.88)">
        <path
          d="M64 108 44 84M64 108 51 77M64 108l-5-34M64 108l5-34M64 108l13-31M64 108l20-24"
          stroke={paint("mustard")}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
        <path d="M64 102c-15 6-23 20-26 36-3 18-7 36-12 52h76c-5-16-9-34-12-52-3-16-11-30-26-36Z" fill={paint("mustard")} />
        <path
          d="M60 112 44 188M62 112l-6 76M66 112l6 76M68 112l16 76M54 116 34 188M74 116l20 72M64 112v76"
          stroke={paint("green")}
          strokeWidth="1.6"
          opacity="0.75"
        />
        <path d="M53 107q11 5 22 0" fill="none" stroke={paint("red")} strokeWidth="6" />
        <path d="M37 143q27 11 54 0" fill="none" stroke={paint("red")} strokeWidth="6" />
        <path d="M66 148l8 18M62 148l-5 17" stroke={paint("red")} strokeWidth="4.5" strokeLinecap="round" />
      </g>
    ),
  },
  {
    book: "George Orwell: Rok 1984",
    title: { pl: "Rok 1984", en: "1984" },
    paper: "paper",
    ink: "ink",
    art: (
      <>
        <path d="M4 134c26-42 94-42 120 0-26 42-94 42-120 0Z" fill={paint("ink")} />
        <path d="M15 134c24-32 74-32 98 0-24 32-74 32-98 0Z" fill={paint("paper")} />
        <circle cx="64" cy="134" r="23" fill={paint("red")} />
        <circle cx="64" cy="134" r="11" fill={paint("ink")} />
        <circle cx="72" cy="126" r="4.5" fill={paint("paper")} />
        <path d="M24 101l-7-10M44 91l-4-12M64 88V75M84 91l4-12M104 101l7-10" stroke={paint("ink")} strokeWidth="3.6" strokeLinecap="round" />
      </>
    ),
  },
  {
    book: "Henryk Sienkiewicz: Potop",
    title: { pl: "Potop", en: "The Deluge" },
    paper: "blue",
    ink: "paper",
    art: (
      <>
        <g transform="translate(64 120) rotate(-13)">
          <path d="M-30 26-36-14l19 14L0-26 17 0l19-14-6 40Z" fill={paint("mustard")} />
          <circle cx="-36" cy="-16" r="4" fill={paint("mustard")} />
          <circle cy="-28" r="4.5" fill={paint("mustard")} />
          <circle cx="36" cy="-16" r="4" fill={paint("mustard")} />
          <circle cy="9" r="4" fill={paint("red")} />
          <circle cx="-15" cy="11" r="3" fill={paint("paper")} />
          <circle cx="15" cy="11" r="3" fill={paint("paper")} />
        </g>
        <path d={waves(141, -8)} fill={paint("sky")} />
        <path d={waves(156, -22)} fill={paint("paper")} />
        <path d={waves(171, -12)} fill={paint("ink")} />
      </>
    ),
  },
  {
    book: "Aleksander Fredro: Zemsta",
    title: { pl: "Zemsta", en: "The Revenge" },
    paper: "sky",
    ink: "navy",
    art: (
      <>
        <circle cx="64" cy="116" r="17" fill={paint("yellow")} />
        <path d={wall} fill={paint("red")} />
      </>
    ),
  },
  {
    book: "Antoine de Saint-Exupéry: Mały Książę",
    title: { pl: "Mały Książę", en: "The Little Prince" },
    paper: "blue",
    ink: "paper",
    art: (
      <>
        <circle cx="64" cy="200" r="52" fill={paint("sky")} />
        <circle cx="42" cy="172" r="6" fill={paint("blue")} opacity="0.45" />
        <circle cx="84" cy="180" r="8" fill={paint("blue")} opacity="0.45" />
        <path d="M64 149v-26" stroke={paint("green")} strokeWidth="3" />
        <path d="M64 140c7-7 12-6 14-5-1 5-7 9-14 5Z" fill={paint("green")} />
        <path d="M64 127c-9 0-13-7-11-15l6 3 5-6 5 6 6-3c2 8-2 15-11 15Z" fill={paint("red")} />
        <path d="M46 149v-29a18 18 0 0 1 36 0v29Z" fill={paint("paper")} fillOpacity="0.16" stroke={paint("paper")} strokeWidth="2" />
        <path
          d="M22 96l2.5 6.500L31 105l-6.5 2.500L22 114l-2.5-6.500L13 105l6.5-2.500ZM108 118l2 5 5 2-5 2-2 5-2-5-5-2 5-2ZM100 82l1.6 4.400L106 88l-4.4 1.600L100 94l-1.6-4.400L94 88l4.4-1.600ZM20 138l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.500Z"
          fill={paint("yellow")}
        />
      </>
    ),
  },
  {
    book: "Władysław Stanisław Reymont: Chłopi",
    title: { pl: "Chłopi", en: "The Peasants" },
    paper: "mustard",
    ink: "navy",
    art: (
      <>
        <path d="M32 134a32 32 0 0 1 64 0Z" fill={paint("red")} />
        <path d="M-6 134h140v56H-6Z" fill={paint("green")} />
        <path
          d="M64 134-48 190h26ZM64 134 0 190h18ZM64 134 38 190h14ZM64 134l8 56h14ZM64 134l44 56h18ZM64 134l84 56h30Z"
          fill={paint("navy")}
        />
      </>
    ),
  },
  {
    book: "William Shakespeare: Makbet",
    title: { pl: "Makbet", en: "Macbeth" },
    paper: "paper",
    ink: "ink",
    art: (
      <>
        <circle cx="64" cy="132" r="40" fill={paint("red")} />
        <g transform="rotate(24 64 132)">
          <path d="M56 106h16v52l-8 20-8-20Z" fill={paint("sky")} />
          <path d="M64 106h8v52l-8 20Z" fill={paint("blue")} />
          <path d="M42 98h44v8H42Z" fill={paint("ink")} />
          <path d="M59 80h10v18H59Z" fill={paint("ink")} />
          <circle cx="64" cy="77" r="6.5" fill={paint("mustard")} />
        </g>
      </>
    ),
  },
  {
    book: "Lucy Maud Montgomery: Ania z Zielonego Wzgórza",
    title: { pl: "Ania z\u00a0Zielonego Wzgórza", en: "Anne of Green Gables" },
    paper: "green",
    ink: "paper",
    art: (
      <>
        <path d="M24 190c1-28 8-42 40-46 32 4 39 18 40 46Z" fill={paint("sky")} />
        <path d="M40 120c-1 20 9 31 24 31s25-11 24-31Z" fill={paint("red")} />
        <path d="M64 124v27" stroke={paint("green")} strokeWidth="1.4" />
        <path d="M44 126c-2 10-3 14-3 16M84 126c2 10 3 14 3 16" stroke={paint("red")} strokeWidth="12" strokeLinecap="round" />
        {[0, 1, 2, 3].map((place) => (
          <g key={place} fill={paint("red")} stroke={paint("green")} strokeWidth="1.2">
            <ellipse cx={42.5 - place * 0.8} cy={135 + place * 10} rx={8.5 - place * 0.8} ry="7" />
            <ellipse cx={85.5 + place * 0.8} cy={135 + place * 10} rx={8.5 - place * 0.8} ry="7" />
          </g>
        ))}
        <path d="M34 171h12M82 171h12" stroke={paint("yellow")} strokeWidth="5" strokeLinecap="round" />
        <path d="M40 174l-4 10M88 174l4 10" stroke={paint("red")} strokeWidth="7" strokeLinecap="round" />
        <path d="M40 122c-2-20 8-30 24-30s26 10 24 30Z" fill={paint("mustard")} />
        <path d="M39.5 112h49l.5 9h-50Z" fill={paint("navy")} />
        <ellipse cx="64" cy="124" rx="43" ry="8.5" fill={paint("mustard")} />
      </>
    ),
  },
  {
    book: "Juliusz Słowacki: Balladyna",
    title: { pl: "Balladyna", en: "Balladyna" },
    paper: "ink",
    ink: "paper",
    art: (
      <>
        <circle cx="64" cy="146" r="22" fill={paint("red")} />
        {berries.map(({ x, y, light }) => (
          <g key={`${x} ${y}`}>
            <circle cx={x} cy={y} r="8" fill={paint("red")} stroke={paint("ink")} strokeWidth="1.2" />
            {light && <circle cx={x - 2.4} cy={y - 2.4} r="1.7" fill={paint("paper")} opacity="0.8" />}
          </g>
        ))}
        <path d="M37 119l-7-32 18 13 16-22 16 22 18-13-7 32Z" fill={paint("mustard")} />
        <path d="M38 113h52" stroke={paint("ink")} strokeWidth="2" />
        <circle cx="64" cy="102" r="3.6" fill={paint("ink")} />
      </>
    ),
  },
  {
    book: "Stefan Żeromski: Syzyfowe prace",
    title: { pl: "Syzyfowe prace", en: "The Labours of Sisyphus" },
    paper: "red",
    ink: "paper",
    art: (
      <>
        <path d="M-6 190 134 118v72Z" fill={paint("ink")} />
        <circle cx="79" cy="117" r="25" fill={paint("paper")} />
        <path d="M68 104l9 6-3 9M90 124l-8 6" fill="none" stroke={paint("sky")} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M45 135 32 144l-1 13-8 10M32 144l-3 11 9 6" fill="none" stroke={paint("yellow")} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M33 143l19-9" stroke={paint("yellow")} strokeWidth="4" strokeLinecap="round" />
        <circle cx="35" cy="133" r="5.5" fill={paint("yellow")} />
      </>
    ),
  },
];
