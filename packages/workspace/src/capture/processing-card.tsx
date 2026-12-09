// What takes the recording pill's place once recording stops: the
// transcription's progress, with the way to stop it; or, if it failed, why,
// and what can be done (try again, or let the recording go). Only the progress
// leaf re-renders as the percentage moves.

import { useMessages } from '@evidra/i18n';
import { Button, Icon, ProcessingChip } from '@evidra/ui';
import {
  CaptureContext,
  useCaptureError,
  useCaptureProgress,
  useCaptureSend,
} from './capture-context';
import { captureMessages } from '../messages/capture';

const cardClass = 'w-full max-w-sm rounded-xl border border-line-strong bg-surface p-4 shadow-menu';

function Progress() {
  const t = useMessages(captureMessages).processing;
  const progress = useCaptureProgress();
  return (
    <>
      <div className="flex items-center gap-3">
        <ProcessingChip label={t.title} />
        <span className="ml-auto font-mono text-sm tabular-nums text-secondary">{progress}%</span>
      </div>
      <progress aria-label={t.label} value={progress} max={100} className="mt-3 h-1.5 w-full" />
    </>
  );
}

export function ProcessingCard() {
  const t = useMessages(captureMessages).processing;
  const send = useCaptureSend();
  return (
    <section aria-label={t.label} className={cardClass}>
      <Progress />
      <div className="mt-3 flex items-end gap-3">
        <p className="flex-1 text-xs leading-5 text-secondary">{t.body}</p>
        {/* stopping keeps the recording or file: "Try again" picks it up */}
        <Button variant="secondary" className="min-h-9" onClick={() => send({ type: 'CANCEL' })}>
          {t.stop}
        </Button>
      </div>
    </section>
  );
}

export function FailedCard({ canRetry }: { canRetry: boolean }) {
  const t = useMessages(captureMessages).processing;
  const error = useCaptureError();
  const send = useCaptureSend();
  const upload = CaptureContext.useSelector((s) => s.context.method === 'upload');
  return (
    <section role="alert" className={cardClass}>
      <p className="flex items-start gap-2 text-sm leading-6">
        <Icon name="warning" className="mt-0.5 shrink-0 text-warning" />
        {error}
      </p>
      {canRetry && (
        <p className="mt-1 text-xs leading-5 text-secondary">
          {upload ? t.retryUpload : t.retryRecording}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button className="min-h-9" onClick={() => send({ type: 'DISMISS' })}>
          {!canRetry ? t.close : upload ? t.discardUpload : t.discardRecording}
        </Button>
        {canRetry && (
          <Button variant="primary" className="min-h-9" onClick={() => send({ type: 'RETRY' })}>
            {t.tryAgain}
          </Button>
        )}
      </div>
    </section>
  );
}
