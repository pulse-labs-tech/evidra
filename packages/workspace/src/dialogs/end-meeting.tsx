import { Button } from '@evidra/ui';
import { useNavigate } from '@tanstack/react-router';
import { useCaptureSend, useCaptureStatus } from '../capture/capture-context';
import { useUiActions } from '../shell/ui-state';

export function EndMeetingDialog() {
  const { title } = useCaptureStatus();
  const send = useCaptureSend();
  const { closeDialog, openDialog } = useUiActions();
  const navigate = useNavigate();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">
        End “{title || 'Untitled meeting'}” and prepare the transcript, cited summary, and action
        items? Your notes will remain available.
      </p>
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>Keep recording</Button>
        <Button
          variant="danger"
          onClick={() => {
            send({ type: 'END' });
            openDialog({ id: 'processing' });
            // processing runs in the popup; the page behind it is Home
            void navigate({ to: '/' });
          }}
        >
          End & process meeting
        </Button>
      </div>
    </>
  );
}
