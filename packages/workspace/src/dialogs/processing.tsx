// Progress while a capture is turned into a transcript: opens when processing
// starts, can be closed (the work continues in the background) and ends on a
// link to the new transcript. A failure shows its reason and the way forward.
// This is the only place processing is shown; there is no processing page.

import { formatTime } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Button, buttonClass, chevronNudge, cn, Icon, ProcessingChip } from '@evidra/ui';
import { Link, useNavigate } from '@tanstack/react-router';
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
import { commonMessages } from '../messages/common';
import { dialogMessages } from '../messages/dialogs';
import { useUiActions } from '../shell/ui-state';

/** Reads status only (it changes on transitions); the progress is read by the leaf below. */
export function ProcessingDialog() {
  const t = useMessages(dialogMessages).processing;
  const { processing, failed, canRetry } = useCaptureStatus();
  if (!processing) return <p className="text-sm text-secondary">{t.idle}</p>;
  return failed ? <ProcessingFailed canRetry={canRetry} /> : <ProcessingProgress />;
}

function ProcessingFailed({ canRetry }: { canRetry: boolean }) {
  const t = useMessages(dialogMessages).processing;
  const common = useMessages(commonMessages);
  const error = useCaptureError();
  const send = useCaptureSend();
  const { closeDialog } = useUiActions();
  const navigate = useNavigate();
  const upload = CaptureContext.useSelector((s) => s.context.method === 'upload');
  return (
    <>
      <p className="flex items-start gap-2 text-sm leading-6">
        <Icon name="warning" className="mt-0.5 shrink-0 text-warning" />
        {error}
      </p>
      {canRetry && (
        <p className="mt-2 text-sm leading-6 text-secondary">
          {upload ? t.retryUpload : t.retryRecording}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button
          onClick={() => {
            send({ type: 'DISMISS' });
            closeDialog();
            void navigate({ to: '/' });
          }}
        >
          {!canRetry ? common.close : upload ? t.discardUpload : t.discardRecording}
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

function ProcessingProgress() {
  const t = useMessages(dialogMessages).processing;
  const common = useMessages(commonMessages);
  const { title } = useCaptureStatus();
  const progress = useCaptureProgress();
  const result = useCaptureResult();
  const method = CaptureContext.useSelector((s) => s.context.method);
  const send = useCaptureSend();
  const { closeDialog } = useUiActions();
  const done = progress >= 100;
  const timing = result?.timing;

  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        {done ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success">
            <Icon name="check" />
          </span>
        ) : (
          <ProcessingChip label={t.transcribing(progress)} />
        )}
        {done && <p className="text-sm font-medium">{t.ready}</p>}
      </div>
      <p className="mb-4 flex gap-2 text-sm leading-6 text-secondary">
        <Icon name="shield" className="mt-0.5 shrink-0" />
        {done
          ? timing
            ? t.timing(formatTime(timing.audioSeconds), formatTime(timing.processingSeconds))
            : t.madeHere
          : t.working(title || common.yourMeeting)}
      </p>
      <ProcessingStages method={method} progress={progress} />
      {!done && (
        <div className="mt-5">
          <NotifyInvite />
        </div>
      )}
      <div className="mt-6 flex justify-end gap-3">
        {done && result ? (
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
