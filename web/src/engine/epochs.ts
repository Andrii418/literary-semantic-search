export const EPOCHS = [
  "Starożytność",
  "Średniowiecze",
  "Renesans",
  "Barok",
  "Oświecenie",
  "Romantyzm",
  "Pozytywizm",
  "Modernizm",
  "Dwudziestolecie międzywojenne",
  "Współczesność",
];

export function ageOf(epoch: string): number {
  const place = EPOCHS.indexOf(epoch.split(", ")[0]);
  return place < 0 ? EPOCHS.length : place;
}
