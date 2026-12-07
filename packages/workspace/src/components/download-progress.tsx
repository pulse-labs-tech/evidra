// The model download's progress bar. It reads the progress itself, so a tick
// re-renders only this leaf and not the panel or screen around it.

import { useMessages } from '@evidra/i18n';
import { formatMegabytes, useDownloadProgress } from '../data/speech-model';
import { settingsMessages } from '../messages/settings';
import type { SpeechModel } from '../platform';

export function DownloadProgressBar({ model }: { model: SpeechModel }) {
  const label = useMessages(settingsMessages).model.progress;
  const progress = useDownloadProgress(model);
  // before the first tick the total is unknown: an indeterminate bar
  if (!progress) return <progress aria-label={label} className="h-2 w-full" />;
  const percent = progress.total
    ? Math.min(100, Math.floor((progress.received / progress.total) * 100))
    : 0;
  return (
    <>
      <progress
        aria-label={label}
        value={progress.received}
        max={progress.total}
        className="h-2 w-full"
      />
      <p className="mt-2 flex justify-between font-mono text-xs tabular-nums text-secondary">
        <span>
          {formatMegabytes(progress.received)} / {formatMegabytes(progress.total)}
        </span>
        <strong className="font-medium text-ink">{percent}%</strong>
      </p>
    </>
  );
}
