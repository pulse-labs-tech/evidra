import { useMessages } from '@evidra/i18n';
import { Button } from '@evidra/ui';
import { useNavigate } from '@tanstack/react-router';
import { useCaptureSend, useCaptureStatus } from '../capture/capture-context';
import { commonMessages } from '../messages/common';
import { dialogMessages } from '../messages/dialogs';
import { useUiActions } from '../shell/ui-state';

export function EndMeetingDialog() {
  const t = useMessages(dialogMessages).end;
  const common = useMessages(commonMessages);
  const { title } = useCaptureStatus();
  const send = useCaptureSend();
  const { closeDialog, openDialog } = useUiActions();
  const navigate = useNavigate();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">{t.body(title || common.untitledMeeting)}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>{t.keep}</Button>
        <Button
          variant="danger"
          onClick={() => {
            // the transcription runs in its dialog; the page behind it is Home
            send({ type: 'END' });
            openDialog({ id: 'processing' });
            void navigate({ to: '/' });
          }}
        >
          {t.confirm}
        </Button>
      </div>
    </>
  );
}
