// Progress while a capture is turned into a transcript: opens when processing
// starts, can be closed (the work continues in the background) and ends on a
// link to the new transcript. A failure shows its reason and the way forward.

import { Button, buttonClass, Icon } from '@evidra/ui';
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
import { useUiActions } from '../shell/ui-state';

export function ProcessingDialog() {
  const { processing, failed, canRetry, title } = useCaptureStatus();
  const progress = useCaptureProgress();
  const result = useCaptureResult();
  const error = useCaptureError();
  const send = useCaptureSend();
  const method = CaptureContext.useSelector((s) => s.context.method);
  const { closeDialog } = useUiActions();
  const navigate = useNavigate();

  if (!processing) return <p className="text-sm text-secondary">Nothing is processing.</p>;

  if (failed) {
    return (
      <>
        <p className="flex items-start gap-2 text-sm leading-6">
          <Icon name="warning" className="mt-0.5 shrink-0 text-warning" />
          {error}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button
            onClick={() => {
              send({ type: 'DISMISS' });
              closeDialog();
              void navigate({ to: '/' });
            }}
          >
            {canRetry ? 'Discard' : 'Close'}
          </Button>
          {canRetry && (
            <Button variant="primary" onClick={() => send({ type: 'RETRY' })}>
              Try again
            </Button>
          )}
        </div>
      </>
    );
  }

  const done = progress >= 100;
  return (
    <>
      <p className="mb-4 flex gap-2 text-sm text-secondary">
        <Icon name="shield" />
        {done
          ? 'Your transcript is ready.'
          : `Transcribing ${title || 'your meeting'} on this device. Nothing is uploaded.`}
      </p>
      <ProcessingStages method={method} progress={progress} />
      <div className="mt-6 flex justify-end gap-3">
        {done && result ? (
          <Link
            to="/meetings/$meetingId"
            params={{ meetingId: result.meetingId }}
            onClick={closeDialog}
            className={buttonClass('primary')}
          >
            <Icon name="file" />
            Open transcript
          </Link>
        ) : (
          <Button onClick={closeDialog}>Continue in background</Button>
        )}
      </div>
    </>
  );
}
