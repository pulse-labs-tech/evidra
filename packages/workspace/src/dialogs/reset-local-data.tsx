import { Button, HoldToConfirm } from '@evidra/ui';
import { useResetLocalData } from '../data/queries';
import { useUiActions } from '../shell/ui-state';

export function ResetLocalDataDialog() {
  const { closeDialog, notify } = useUiActions();
  const reset = useResetLocalData();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">
        {
          'This deletes every meeting on this device: recordings, transcripts, notes and activity. Your profile is kept. This cannot be undone.'
        }
      </p>
      {reset.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {reset.error.message}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>Cancel</Button>
        <HoldToConfirm
          confirmedLabel="Meetings deleted"
          onConfirm={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                closeDialog();
                notify('All meetings deleted');
              },
            })
          }
        >
          Hold to delete everything
        </HoldToConfirm>
      </div>
    </>
  );
}
