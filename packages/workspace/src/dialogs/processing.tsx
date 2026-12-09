// Progress while a recording or a file is turned into a transcript: opens when
// transcription starts, can be closed (the work goes on in the background, the
// shell's banner and Home say how far it is) and ends on a link to the new
// transcript. A failure shows its reason and the way forward. Only the leaves
// that print the percentage re-render as it moves.

import { formatTime } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Button, buttonClass, chevronNudge, cn, Icon, ProcessingChip } from '@evidra/ui';
import { Link } from '@tanstack/react-router';
import {
  CaptureContext,
  useCaptureError,
  useCaptureProgress,
  useCaptureResult,
  useCaptureSend,
  useCaptureStatus,
} from '../capture/capture-context';
import { ProcessingStages } from '../capture/processing-stages';
import { NotifyInvite } from '../components/notify-invite';
import { captureMessages } from '../messages/capture';
import { useUiActions } from '../shell/ui-state';

/** Reads status only (it changes on transitions). */
export function ProcessingDialog() {
  const t = useMessages(captureMessages).processing;
  const { processing, failed, canRetry } = useCaptureStatus();
  if (!processing) return <p className="text-sm text-secondary">{t.idle}</p>;
  return failed ? <ProcessingFailed canRetry={canRetry} /> : <ProcessingProgress />;
}

function ProcessingFailed({ canRetry }: { canRetry: boolean }) {
  const t = useMessages(captureMessages).processing;
  const error = useCaptureError();
  const send = useCaptureSend();
  const { closeDialog } = useUiActions();
  const upload = CaptureContext.useSelector((s) => s.context.method === 'upload');
  return (
    <>
      <p role="alert" className="flex items-start gap-2 text-sm leading-6">
        <Icon name="warning" className="mt-0.5 shrink-0 text-warning" />
        {error}
      </p>
      {canRetry && (
        <p className="mt-2 text-sm leading-6 text-secondary">
          {upload ? t.retryUpload : t.retryRecording}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button
          onClick={() => {
            send({ type: 'DISMISS' });
            closeDialog();
          }}
        >
          {!canRetry ? t.close : upload ? t.discardUpload : t.discardRecording}
        </Button>
        {canRetry && (
          <Button variant="primary" onClick={() => send({ type: 'RETRY' })}>
            {t.tryAgain}
          </Button>
        )}
      </div>
    </>
  );
}

/** The chip, the percentage and the bar: the leaf that moves with the progress. */
function ProgressBar() {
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

/** The steps, as far as they have come. */
function Stages() {
  const method = CaptureContext.useSelector((s) => s.context.method);
  const progress = useCaptureProgress();
  return <ProcessingStages method={method} progress={progress} />;
}

function ProcessingProgress() {
  const t = useMessages(captureMessages).processing;
  const { title, ready } = useCaptureStatus();
  const result = useCaptureResult();
  const send = useCaptureSend();
  const { closeDialog } = useUiActions();
  const timing = result?.timing;

  return (
    <>
      {ready ? (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success">
            <Icon name="check" />
          </span>
          <p className="text-sm font-medium">{t.ready}</p>
        </div>
      ) : (
        <ProgressBar />
      )}
      <p className="mt-4 flex gap-2 text-sm leading-6 text-secondary">
        <Icon name="shield" className="mt-0.5 shrink-0" />
        {ready
          ? timing
            ? t.timing(formatTime(timing.audioSeconds), formatTime(timing.processingSeconds))
            : t.madeHere
          : t.working(title)}
      </p>
      <div className="mt-2">
        <Stages />
      </div>
      {!ready && (
        <div className="mt-5">
          <NotifyInvite />
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        {ready && result ? (
          <Link
            to="/meetings/$meetingId"
            params={{ meetingId: result.meetingId }}
            onClick={closeDialog}
            className={cn(buttonClass('primary'), 'group')}
          >
            <Icon name="file" />
            {t.openTranscript}
            <Icon name="arrow" className={chevronNudge} />
          </Link>
        ) : (
          <>
            {/* stopping keeps the recording or file: "Try again" picks it up */}
            <Button onClick={() => send({ type: 'CANCEL' })}>{t.stop}</Button>
            <Button variant="secondary" onClick={closeDialog}>
              {t.background}
            </Button>
          </>
        )}
      </div>
    </>
  );
}
