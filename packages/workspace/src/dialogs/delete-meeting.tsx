import { Button, HoldToConfirm } from '@evidra/ui';
import { useNavigate } from '@tanstack/react-router';
import { useDeleteMeeting } from '../data/queries';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export function DeleteMeetingDialog({ meetingId, title }: { meetingId: string; title: string }) {
  const { closeDialog, notify } = useUiActions();
  const { platform } = useServices();
  const navigate = useNavigate();
  const remove = useDeleteMeeting();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">
        “{title}” and its transcript, notes and activity
        {platform.recordings ? ', and its recording,' : ''} are deleted from this device. This
        cannot be undone.
      </p>
      {remove.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {remove.error.message}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>Cancel</Button>
        <HoldToConfirm
          confirmedLabel="Meeting deleted"
          onConfirm={() =>
            // leave the meeting's page first, so it never renders a meeting that is gone
            void navigate({ to: '/meetings' }).then(() =>
              remove.mutate(meetingId, {
                onSuccess: () => {
                  closeDialog();
                  notify('Meeting deleted');
                },
              }),
            )
          }
        >
          Hold to delete meeting
        </HoldToConfirm>
      </div>
    </>
  );
}
