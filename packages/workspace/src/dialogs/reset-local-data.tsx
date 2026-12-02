import { Button, HoldToConfirm } from '@evidra/ui';
import { useResetLocalData } from '../data/queries';
import { useUiActions } from '../shell/ui-state';

export function ResetLocalDataDialog() {
  const { closeDialog, notify } = useUiActions();
  const reset = useResetLocalData();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">
        This clears your notes, summary edits, and action changes on this device and restores the
        sample workspace. Your profile and connections are kept.
      </p>
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>Cancel</Button>
        <HoldToConfirm
          confirmedLabel="Local data reset"
          onConfirm={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                closeDialog();
                notify('Local notes and edits reset');
              },
            })
          }
        >
          Hold to reset local data
        </HoldToConfirm>
      </div>
    </>
  );
}
