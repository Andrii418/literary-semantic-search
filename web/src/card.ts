import type { Entry, Mark } from "./engine/types";
import { FEATHER, VEIN } from "./feather";
import { plain } from "./options";
import { initialsOf } from "./portraits";

export const SHAPES = {
  square: { width: 1080, height: 1080, margin: 84, oval: 176, largest: 88, scale: 1 },
  tall: { width: 1080, height: 1350, margin: 84, oval: 204, largest: 92, scale: 1.1 },
  wide: { width: 1920, height: 1080, margin: 120, oval: 308, largest: 100, scale: 1.3 },
};

export const COLORS = {
  navy: { paper: "#1d3557", ink: "#f7f1e1", soft: "#b9c7dc", marker: "#ffe45e", marked: "#14233d", quill: "#ffe45e" },
  cream: { paper: "#f7f1e1", ink: "#14233d", soft: "#566273", marker: "#ffe45e", marked: "#14233d", quill: "#1d3557" },
  yellow: { paper: "#ffe45e", ink: "#14233d", soft: "#4d4a2a", marker: "#fffdf2", marked: "#14233d", quill: "#1d3557" },
};

export type Shape = keyof typeof SHAPES;
export type Color = keyof typeof COLORS;

export interface Design {
  shape: Shape;
  color: Color;
  sentence: boolean;
}

export interface Line {
  start: number;
  end: number;
}

interface Size {
  width: number;
  height: number;
}

interface Box extends Size {
  x: number;
  y: number;
}

interface Fitted {
  size: number;
  lines: Line[];
}

type Measure = (text: string) => number;

const LEADING = 1.46;
const STRIP = 1.24;
const VERSE_LEAST = 38;
const SMALLEST = 20;
const CLOSE = 1.26;
const GAP = 8;
const BESIDE = 34;
const BRAND = 232;
const COLUMN = 440;
const READ = '"Literata Variable", Georgia, serif';
const UI = '"Instrument Sans Variable", system-ui, sans-serif';
const QUOTE = `500 $ ${READ}`;
const NAME = `600 $ ${READ}`;
const LABEL = `600 $ ${UI}`;
const LIGHT = `400 $ ${UI}`;
const OVAL = { paper: "#3c6299", ink: "#f7f1e1" };
const ADDRESS = "quilldex.vercel.app";

export const tied = (text: string) =>
  text.replace(/ (?=[—–])/g, "\u00a0").replace(/(?<=^[—–]|(?:^|[\s(„«])\p{L}) /gmu, "\u00a0");

export function wrapped(text: string, width: number, measure: Measure): Line[] {
  const lines: Line[] = [];
  let from = 0;
  for (const verse of text.split("\n")) {
    let line: Line | null = null;
    for (const word of verse.matchAll(/[^ ]+/g)) {
      const start = from + word.index;
      const end = start + word[0].length;
      if (line && measure(text.slice(line.start, end)) <= width) {
        line.end = end;
      } else {
        line = { start, end };
        lines.push(line);
      }
    }
    if (!line) lines.push({ start: from, end: from });
    from += verse.length + 1;
  }
  return lines;
}

function balanced(text: string, lines: Line[], width: number, measure: Measure): Line[] {
  let least = width / 2;
  let most = width;
  while (most - least > 4) {
    const middle = (least + most) / 2;
    if (wrapped(text, middle, measure).length > lines.length) least = middle;
    else most = middle;
  }
  return wrapped(text, most, measure);
}

export function fitted(
  text: string,
  { width, height }: Size,
  largest: number,
  measureAt: (size: number) => Measure,
): Fitted {
  const verses = text.split("\n").length;
  const widest = (lines: Line[], measure: Measure) =>
    Math.max(...lines.map(({ start, end }) => measure(text.slice(start, end))));
  for (const [least, whole] of [
    [VERSE_LEAST, true],
    [SMALLEST, false],
  ] as const) {
    if (whole && verses === 1) continue;
    for (let size = largest; size >= least; size -= 2) {
      const measure = measureAt(size);
      const lines = wrapped(text, width, measure);
      if (lines.length * size * LEADING > height || widest(lines, measure) > width) continue;
      if (whole && lines.length > verses) continue;
      return { size, lines: verses === 1 && lines.length < 9 ? balanced(text, lines, width, measure) : lines };
    }
  }
  return { size: SMALLEST, lines: wrapped(text, width, measureAt(SMALLEST)) };
}

export function quoted({ text, mark }: Pick<Entry, "text" | "mark">, sentence: boolean): { text: string; mark: Mark | null } {
  if (!mark) return { text: tied(text.trim()), mark: null };
  const chosen = text.slice(mark.start, mark.end).trim();
  if (sentence) return { text: tied(chosen), mark: { start: 0, end: chosen.length } };
  const start = text.indexOf(chosen, mark.start);
  return { text: tied(text), mark: { start, end: start + chosen.length } };
}

export function fileName({ author, title }: Pick<Entry, "author" | "title">): string {
  const words = plain(`quilldex ${author} ${title}`).split(" ");
  return `${words.slice(0, 10).join("-")}.png`;
}

const fontOf = (font: string, size: number) => font.replace("$", `${size}px`);

export async function drawCard(
  canvas: HTMLCanvasElement,
  entry: Entry,
  { shape, color, sentence }: Design,
  portrait: string | undefined,
  licence: string,
): Promise<void> {
  const quote = quoted(entry, sentence);
  const names = [entry.author, entry.title, licence, "Quilldex", ADDRESS].join(" ");
  const [picture] = await Promise.all([
    portrait ? loaded(portrait) : null,
    document.fonts.load(fontOf(QUOTE, 60), quote.text + names),
    document.fonts.load(fontOf(NAME, 34), names),
    document.fonts.load(fontOf(LABEL, 34), names),
  ]);
  const { width, height, margin, largest, scale, ...rest } = SHAPES[shape];
  const colors = COLORS[color];
  const wide = shape === "wide";
  const oval = { width: rest.oval, height: rest.oval * 1.25 };
  const right = width - margin;
  const bottom = height - margin;
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = colors.paper;
  pen.fillRect(0, 0, width, height);

  const measureAt = (font: string) => (size: number) => {
    pen.font = fontOf(font, size);
    return (text: string) => pen.measureText(text).width;
  };
  const write = (text: string, x: number, y: number, ink: string) => {
    pen.fillStyle = ink;
    pen.fillText(text, x, y);
  };

  const room = wide ? COLUMN : right - margin - oval.width - BESIDE - BRAND * scale - BESIDE;
  const parts = [
    { text: entry.author, font: LABEL, largest: 33 * scale, rows: 2, ink: colors.ink },
    { text: entry.title, font: QUOTE, largest: 38 * scale, rows: 3, ink: colors.ink },
    { text: licence, font: LIGHT, largest: 23 * scale, rows: 2, ink: colors.soft },
  ]
    .filter(({ text }) => text)
    .map((part) => ({
      ...part,
      ...fitted(part.text, { width: room, height: part.rows * part.largest * LEADING + 1 }, part.largest, measureAt(part.font)),
    }));
  const source = parts.reduce((sum, { size, lines }) => sum + lines.length * size * CLOSE + GAP, -GAP);

  const stack = oval.height + BESIDE + source;
  const top = wide ? (height - stack) / 2 : bottom - oval.height;
  drawPortrait(pen, picture, entry.author, { x: margin, y: top, ...oval });

  let y = wide ? top + oval.height + BESIDE : top + (oval.height - source) / 2;
  for (const { text, font, size, lines, ink } of parts) {
    pen.font = fontOf(font, size);
    for (const { start, end } of lines) {
      write(text.slice(start, end), wide ? margin : margin + oval.width + BESIDE, y + size, ink);
      y += size * CLOSE;
    }
    y += GAP;
  }

  pen.textAlign = "right";
  pen.font = fontOf(LIGHT, 23 * scale);
  write(ADDRESS, right, bottom - 7, colors.soft);
  pen.font = fontOf(NAME, 36 * scale);
  write("Quilldex", right, bottom - 7 - 37 * scale, colors.ink);
  const name = pen.measureText("Quilldex").width;
  pen.textAlign = "left";
  drawQuill(pen, right - name - 50 * scale, bottom - 7 - 71 * scale, 1.3 * scale, colors.quill, colors.paper);

  const box: Box = wide
    ? { x: margin + COLUMN + 100, y: margin, width: right - margin - COLUMN - 100, height: bottom - margin - 140 }
    : { x: margin, y: margin, width: right - margin, height: top - margin - 56 };
  const { size, lines } = fitted(quote.text, box, largest, measureAt(QUOTE));
  pen.font = fontOf(QUOTE, size);
  y = box.y + (box.height - lines.length * size * LEADING) / 2;
  for (const { start, end } of lines) {
    const from = Math.max(start, Math.min(end, quote.mark?.start ?? end));
    const to = Math.max(from, Math.min(end, quote.mark?.end ?? end));
    const inside = box.x + pen.measureText(quote.text.slice(start, from)).width;
    const after = inside + pen.measureText(quote.text.slice(from, to)).width;
    const base = y + size * (LEADING / 2 + 0.34);
    if (to > from) {
      pen.fillStyle = colors.marker;
      pen.fillRect(inside - size * 0.14, y + (size * (LEADING - STRIP)) / 2, after - inside + size * 0.28, size * STRIP);
    }
    write(quote.text.slice(start, from), box.x, base, colors.ink);
    write(quote.text.slice(from, to), inside, base, colors.marked);
    write(quote.text.slice(to, end), after, base, colors.ink);
    y += size * LEADING;
  }
}

async function loaded(address: string): Promise<HTMLImageElement | null> {
  const picture = new Image();
  picture.src = address;
  return picture.decode().then(
    () => picture,
    () => null,
  );
}

function drawQuill(pen: CanvasRenderingContext2D, x: number, y: number, scale: number, ink: string, vein: string) {
  pen.save();
  pen.translate(x, y);
  pen.scale(scale, scale);
  pen.fillStyle = ink;
  pen.fill(new Path2D(FEATHER));
  pen.lineWidth = 1.3;
  pen.strokeStyle = vein;
  pen.stroke(new Path2D(VEIN));
  pen.restore();
}

function drawPortrait(pen: CanvasRenderingContext2D, picture: HTMLImageElement | null, author: string, box: Box) {
  const { x, y, width, height } = box;
  const initials = initialsOf(author);
  pen.save();
  pen.beginPath();
  pen.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, 2 * Math.PI);
  pen.clip();
  pen.fillStyle = OVAL.paper;
  pen.fillRect(x, y, width, height);
  if (picture) {
    pen.imageSmoothingQuality = "high";
    pen.drawImage(picture, x, y, width, height);
  } else if (initials) {
    pen.font = fontOf(QUOTE, width * 0.38);
    pen.textAlign = "center";
    pen.fillStyle = OVAL.ink;
    pen.fillText(initials, x + width / 2, y + height / 2 + width * 0.13);
  } else {
    const scale = width / 58;
    drawQuill(pen, x + width / 2 - 16 * scale, y + height / 2 - 16 * scale, scale, OVAL.ink, OVAL.paper);
  }
  pen.restore();
}
