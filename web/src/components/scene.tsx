import type { CSSProperties } from "react";
import { FEATHER, VEIN } from "../feather";

type Spine = [title: string, width: number, height: number, color: string, ink: string];

const FLOOR = 236;
const GAP = 2;

const far: Spine[] = [
  ["Kordian", 30, 140, "blue", "yellow"],
  ["Antygona", 26, 118, "paper", "red"],
  ["Hamlet", 34, 160, "red", "paper"],
  ["Iliada", 28, 132, "mustard", "navy"],
  ["Odyseja", 28, 132, "mustard", "navy"],
  ["Skąpiec", 24, 112, "green", "paper"],
  ["Proces", 32, 152, "sky", "navy"],
  ["Makbet", 26, 126, "ink", "paper"],
  ["Ogniem i mieczem", 38, 168, "blue", "paper"],
  ["Granica", 28, 138, "red", "mustard"],
  ["Przedwiośnie", 34, 156, "paper", "green"],
  ["Faust", 24, 120, "green", "mustard"],
  ["Balladyna", 30, 148, "sky", "red"],
  ["Nad Niemnem", 36, 162, "ink", "sky"],
  ["Kandyd", 22, 110, "mustard", "red"],
  ["Ludzie bezdomni", 34, 154, "blue", "paper"],
  ["Treny", 20, 104, "paper", "navy"],
  ["Romeo i Julia", 30, 146, "red", "paper"],
  ["Satyry", 24, 122, "green", "paper"],
  ["Don Kichot", 40, 170, "sky", "navy"],
  ["Trylogia", 30, 134, "ink", "mustard"],
  ["Boska komedia", 38, 158, "paper", "red"],
];

const near: Spine[] = [
  ["Zemsta", 28, 126, "red", "paper"],
  ["Pan Tadeusz", 42, 174, "mustard", "navy"],
  ["Dziady", 30, 150, "ink", "paper"],
  ["Lalka", 36, 160, "sky", "red"],
  ["Potop I", 27, 136, "blue", "paper"],
  ["Potop II", 27, 136, "blue", "paper"],
  ["Potop III", 27, 136, "blue", "paper"],
  ["Wesele", 26, 166, "green", "mustard"],
];

const lying: Spine[] = [
  ["Syzyfowe prace", 172, 32, "green", "paper"],
  ["Krzyżacy", 146, 28, "paper", "red"],
  ["Chłopi", 158, 30, "red", "mustard"],
];

const paint = (name: string) => `var(--art-${name})`;
const widthOf = (row: Spine[]) => row.reduce((sum, [, width]) => sum + width + GAP, 0);

const fontSize = (title: string, room: number) => Math.min(15, room / (0.58 * title.length));

function Standing({ spine: [title, width, height, color, ink] }: { spine: Spine }) {
  return (
    <>
      <rect y={-height} width={width} height={height} rx="2.5" fill={paint(color)} />
      <path d={`M0 ${13 - height}h${width}M0 ${18 - height}h${width}M0-16h${width}`} stroke={paint(ink)} strokeWidth="2" />
      <text
        transform={`translate(${width / 2 + 5} ${1 - height / 2}) rotate(-90)`}
        fill={paint(ink)}
        fontSize={fontSize(title, height - 44)}
      >
        {title}
      </text>
    </>
  );
}

function Row({ spines, start }: { spines: Spine[]; start: number }) {
  return spines.map((spine, place) => (
    <g key={spine[0]} transform={`translate(${start + widthOf(spines.slice(0, place))} ${FLOOR})`}>
      <Standing spine={spine} />
    </g>
  ));
}

const NEAR = widthOf(near);
const LEANING: Spine = ["Quo vadis", 34, 152, "paper", "navy"];
const PILE = NEAR + 78;
const SIDE = PILE + 172;
const FAR = widthOf(far);

const shares = { "--near": SIDE / FLOOR, "--all": (FAR + SIDE) / FLOOR } as CSSProperties;

export function Scene() {
  return (
    <svg
      className="scene"
      style={shares}
      viewBox={`${-FAR} 0 ${FAR + SIDE} ${FLOOR}`}
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
    >
      <Row spines={far} start={-FAR} />
      <Row spines={near} start={0} />
      <path className="scene-ribbon" d={`M52 ${FLOOR - 1}h9v31l-4.5-5-4.5 5Z`} fill={paint("yellow")} />
      <g transform={`translate(${NEAR + 24} ${FLOOR}) rotate(-9)`}>
        <Standing spine={LEANING} />
      </g>
      {lying.map(([title, width, height, color, ink], place) => {
        const top = FLOOR - lying.slice(0, place + 1).reduce((sum, spine) => sum + spine[2], 0);
        const left = PILE + [0, 14, 5][place];
        return (
          <g key={title} transform={`translate(${left} ${top})`}>
            <rect width={width} height={height} rx="2.5" fill={paint(color)} />
            <path d={`M13 0v${height}M18 0v${height}M${width - 16} 0v${height}`} stroke={paint(ink)} strokeWidth="2" />
            <text x={width / 2} y={height / 2 + 5} fill={paint(ink)} fontSize={fontSize(title, width - 44)}>
              {title}
            </text>
          </g>
        );
      })}
      <g transform={`translate(${PILE + 26} ${FLOOR - 90})`}>
        <path d="M10-31h24v-9H10Z" fill={paint("sky")} />
        <path d="M6-31h32c7 5 10 12 10 20v7a4 4 0 0 1-4 4H0a4 4 0 0 1-4-4v-7c0-8 3-15 10-20Z" fill={paint("ink")} />
        <path d="M5-19h34v11H5Z" fill={paint("paper")} />
        <path d="M11-13.5h22" stroke={paint("navy")} strokeWidth="2" />
        <g transform="translate(4 -155) scale(4.4)">
          <path d={FEATHER} fill={paint("yellow")} />
          <path d={VEIN} fill="none" stroke={paint("mustard")} strokeWidth="0.9" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
