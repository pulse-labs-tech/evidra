// The model download's progress bar. It reads the progress itself, so a tick
// re-renders only this leaf and not the panel or screen around it.

import { formatMegabytes, useDownloadProgress } from '../data/speech-model';
import type { SpeechModel } from '../platform';

export function DownloadProgressBar({ model }: { model: SpeechModel }) {
  const progress = useDownloadProgress(model);
  // before the first tick the total is unknown: an indeterminate bar
  if (!progress) return <progress aria-label="Model download" className="h-2 w-full" />;
  return (
    <>
      <progress
        aria-label="Model download"
        value={progress.received}
        max={progress.total}
        className="h-2 w-full"
      />
      <p className="mt-2 text-right font-mono text-xs text-secondary">
        {formatMegabytes(progress.received)} / {formatMegabytes(progress.total)}
      </p>
    </>
  );
}
