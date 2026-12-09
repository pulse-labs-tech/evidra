import { useMessages } from '@evidra/i18n';
import { Button } from '@evidra/ui';
import { useCaptureSend, useCaptureStatus } from '../capture/capture-context';
import { commonMessages } from '../messages/common';
import { dialogMessages } from '../messages/dialogs';
import { useUiActions } from '../shell/ui-state';

export function EndMeetingDialog() {
  const t = useMessages(dialogMessages).end;
  const common = useMessages(commonMessages);
  const { title } = useCaptureStatus();
  const send = useCaptureSend();
  const { closeDialog } = useUiActions();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">{t.body(title || common.untitledMeeting)}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>{t.keep}</Button>
        <Button
          variant="danger"
          onClick={() => {
            // the session screen behind turns the pill into the transcription's progress
            send({ type: 'END' });
            closeDialog();
          }}
        >
          {t.confirm}
        </Button>
      </div>
    </>
  );
}
