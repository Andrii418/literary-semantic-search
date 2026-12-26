import type { Catalogue, Language, Progress } from "../engine/types";

export interface PanelProps {
  language: Language;
  catalogue: Catalogue | null;
  progress: Progress;
}
