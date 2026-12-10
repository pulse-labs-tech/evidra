import { useMessages } from '@evidra/i18n';
import { Button, HoldToConfirm } from '@evidra/ui';
import { useNavigate } from '@tanstack/react-router';
import { useForgetCaptureResult } from '../capture/capture-context';
import { useDeleteMeeting } from '../data/queries';
import { commonMessages } from '../messages/common';
import { dialogMessages } from '../messages/dialogs';
import { useServices } from '../services';
import { useErrorText } from '../shell/error-text';
import { useUiActions } from '../shell/ui-state';

export function DeleteMeetingDialog({ meetingId, title }: { meetingId: string; title: string }) {
  const t = useMessages(dialogMessages).delete;
  const common = useMessages(commonMessages);
  const errorText = useErrorText();
  const { closeDialog, notify } = useUiActions();
  const { platform } = useServices();
  const navigate = useNavigate();
  const remove = useDeleteMeeting();
  const forget = useForgetCaptureResult();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">
        {t.body(title, Boolean(platform.recordings))}
      </p>
      {remove.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {errorText(remove.error)}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>{common.cancel}</Button>
        <HoldToConfirm
          confirmedLabel={t.done}
          onConfirm={() =>
            // leave the meeting's page first, so it never renders a meeting that is gone
            void navigate({ to: '/meetings' }).then(() =>
              remove.mutate(meetingId, {
                onSuccess: () => {
                  forget(meetingId);
                  closeDialog();
                  notify(t.done);
                },
              }),
            )
          }
        >
          {t.hold}
        </HoldToConfirm>
      </div>
    </>
  );
}
