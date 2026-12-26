import type { Language, Progress } from "../engine/types";
import { filled, texts } from "../i18n";

interface Props {
  language: Language;
  progress: Progress;
  failed: boolean;
  onRetry: () => void;
}

const megabytes = (bytes: number) => Math.round(bytes / 1_000_000);

export function Status({ language, progress, failed, onRetry }: Props) {
  const t = texts[language];
  if (failed) {
    return (
      <div className="status" role="alert">
        <p className="problem">{t.failed}</p>
        <button type="button" className="second" onClick={onRetry}>
          {t.retry}
        </button>
      </div>
    );
  }
  const { loaded, total, ready } = progress;
  if (ready) return <p className="hidden" role="status">{t.searching}</p>;
  const starting = total > 0 && loaded >= total;
  return (
    <div className="status">
      <p role="status">{starting ? t.preparing : t.loading}</p>
      <progress value={total ? loaded : undefined} max={total || undefined} aria-label={t.loading} />
      <p className="status-note">
        {total > 0 && !starting && (
          <strong>{filled(t.loaded, { loaded: megabytes(loaded), total: megabytes(total) })}</strong>
        )}
        {t.loadingNote}
      </p>
    </div>
  );
}
