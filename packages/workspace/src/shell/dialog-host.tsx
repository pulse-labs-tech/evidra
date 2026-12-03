// Renders the open dialog (one at a time) inside the shared Modal.

import { Modal } from '@evidra/ui';
import { useState } from 'react';
import { DeleteMeetingDialog } from '../dialogs/delete-meeting';
import { EndMeetingDialog } from '../dialogs/end-meeting';
import { NewMeetingDialog } from '../dialogs/new-meeting';
import { NotificationsDialog } from '../dialogs/notifications';
import { PermissionDialog } from '../dialogs/permission';
import { ResetLocalDataDialog } from '../dialogs/reset-local-data';
import { SearchDialog } from '../dialogs/search';
import { ShareMeetingDialog } from '../dialogs/share-meeting';
import { useServices } from '../services';
import { type Dialog, useOpenDialog, useUiActions } from './ui-state';
import { useNarrow } from './use-narrow';

const TITLES: Record<Dialog['id'], string> = {
  'new-meeting': 'New meeting',
  search: 'Search workspace',
  'end-meeting': 'End this meeting?',
  'share-meeting': 'Share meeting',
  'delete-meeting': 'Delete this meeting?',
  notifications: 'Notifications',
  'reset-local-data': 'Reset local data?',
  permission: 'Review permissions',
};

// the same dialog deletes everything when there is no sample to restore
const resetTitle = (demo: boolean) => (demo ? TITLES['reset-local-data'] : 'Delete all meetings?');

const permissionTitle = (dialog: Extract<Dialog, { id: 'permission' }>) =>
  dialog.action.kind === 'connect'
    ? `Connect ${dialog.action.name}`
    : dialog.action.kind === 'reconnect-jira'
      ? 'Reconnect Jira'
      : 'Enable workflow?';

export function DialogHost() {
  const { demo } = useServices().platform;
  const dialog = useOpenDialog();
  const { closeDialog } = useUiActions();
  const narrow = useNarrow();
  // the last dialog stays rendered while the Modal plays its close; adjusted
  // during render (not in an effect) so a new dialog shows on its first paint
  const [last, setLast] = useState(dialog);
  if (dialog && dialog !== last) setLast(dialog);
  const shown = dialog ?? last;
  if (!shown) return null;
  return (
    <Modal
      open={dialog !== null}
      title={
        shown.id === 'permission'
          ? permissionTitle(shown)
          : shown.id === 'reset-local-data'
            ? resetTitle(demo)
            : TITLES[shown.id]
      }
      close={closeDialog}
      mobile={narrow}
    >
      {shown.id === 'new-meeting' && <NewMeetingDialog {...shown} />}
      {shown.id === 'search' && <SearchDialog />}
      {shown.id === 'end-meeting' && <EndMeetingDialog />}
      {shown.id === 'share-meeting' && <ShareMeetingDialog meetingId={shown.meetingId} />}
      {shown.id === 'delete-meeting' && (
        <DeleteMeetingDialog meetingId={shown.meetingId} title={shown.title} />
      )}
      {shown.id === 'notifications' && <NotificationsDialog />}
      {shown.id === 'reset-local-data' && <ResetLocalDataDialog />}
      {shown.id === 'permission' && <PermissionDialog action={shown.action} />}
    </Modal>
  );
}
