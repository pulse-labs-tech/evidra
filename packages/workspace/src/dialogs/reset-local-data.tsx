import { Button, HoldToConfirm } from '@evidra/ui';
import { useResetLocalData } from '../data/queries';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export function ResetLocalDataDialog() {
  const { closeDialog, notify } = useUiActions();
  const { demo } = useServices().platform;
  const reset = useResetLocalData();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">
        {demo
          ? 'This clears your notes, summary edits, and action changes on this device and restores the sample workspace. Your profile and connections are kept.'
          : 'This deletes every meeting on this device: recordings, transcripts, notes and activity. Your profile is kept. This cannot be undone.'}
      </p>
      {reset.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {reset.error.message}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>Cancel</Button>
        <HoldToConfirm
          confirmedLabel={demo ? 'Local data reset' : 'Meetings deleted'}
          onConfirm={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                closeDialog();
                notify(demo ? 'Local notes and edits reset' : 'All meetings deleted');
              },
            })
          }
        >
          {demo ? 'Hold to reset local data' : 'Hold to delete everything'}
        </HoldToConfirm>
      </div>
    </>
  );
}
