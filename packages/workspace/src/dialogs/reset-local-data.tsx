import { useMessages } from '@evidra/i18n';
import { Button, HoldToConfirm } from '@evidra/ui';
import { useResetLocalData } from '../data/queries';
import { commonMessages } from '../messages/common';
import { dialogMessages } from '../messages/dialogs';
import { useErrorText } from '../shell/error-text';
import { useUiActions } from '../shell/ui-state';

export function ResetLocalDataDialog() {
  const t = useMessages(dialogMessages).reset;
  const common = useMessages(commonMessages);
  const errorText = useErrorText();
  const { closeDialog, notify } = useUiActions();
  const reset = useResetLocalData();
  return (
    <>
      <p className="text-sm leading-7 text-secondary">{t.body}</p>
      {reset.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {errorText(reset.error)}
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button onClick={closeDialog}>{common.cancel}</Button>
        <HoldToConfirm
          confirmedLabel={t.done}
          onConfirm={() =>
            reset.mutate(undefined, {
              onSuccess: () => {
                closeDialog();
                notify(t.toast);
              },
            })
          }
        >
          {t.hold}
        </HoldToConfirm>
      </div>
    </>
  );
}
