export interface Option {
  value: string;
  label: string;
  hint?: string;
}

export const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export function matching(options: Option[], typed: string, limit: number): Option[] {
  const asked = plain(typed).split(" ").filter(Boolean);
  const starting: Option[] = [];
  const containing: Option[] = [];
  for (const option of options) {
    const text = ` ${plain(`${option.label} ${option.hint ?? ""}`)}`;
    if (asked.every((part) => text.includes(` ${part}`))) starting.push(option);
    else if (asked.every((part) => text.includes(part))) containing.push(option);
  }
  return [...starting, ...containing].slice(0, limit);
}
