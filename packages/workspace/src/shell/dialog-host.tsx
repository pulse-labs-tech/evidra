// Renders the open dialog (one at a time) inside the shared Modal.

import { Modal } from '@evidra/ui';
import { EndMeetingDialog } from '../dialogs/end-meeting';
import { NewMeetingDialog } from '../dialogs/new-meeting';
import { NotificationsDialog } from '../dialogs/notifications';
import { PermissionDialog } from '../dialogs/permission';
import { ResetLocalDataDialog } from '../dialogs/reset-local-data';
import { SearchDialog } from '../dialogs/search';
import { ShareMeetingDialog } from '../dialogs/share-meeting';
import { type Dialog, useOpenDialog, useUiActions } from './ui-state';

const TITLES: Record<Dialog['id'], string> = {
  'new-meeting': 'New meeting',
  search: 'Search workspace',
  'end-meeting': 'End this meeting?',
  'share-meeting': 'Share meeting',
  notifications: 'Notifications',
  'reset-local-data': 'Reset local data?',
  permission: 'Review permissions',
};

const permissionTitle = (dialog: Extract<Dialog, { id: 'permission' }>) =>
  dialog.action.kind === 'connect'
    ? `Connect ${dialog.action.name}`
    : dialog.action.kind === 'reconnect-jira'
      ? 'Reconnect Jira'
      : 'Enable workflow?';

export function DialogHost() {
  const dialog = useOpenDialog();
  const { closeDialog } = useUiActions();
  if (!dialog) return null;
  return (
    <Modal
      title={dialog.id === 'permission' ? permissionTitle(dialog) : TITLES[dialog.id]}
      close={closeDialog}
    >
      {dialog.id === 'new-meeting' && <NewMeetingDialog {...dialog} />}
      {dialog.id === 'search' && <SearchDialog />}
      {dialog.id === 'end-meeting' && <EndMeetingDialog />}
      {dialog.id === 'share-meeting' && <ShareMeetingDialog meetingId={dialog.meetingId} />}
      {dialog.id === 'notifications' && <NotificationsDialog />}
      {dialog.id === 'reset-local-data' && <ResetLocalDataDialog />}
      {dialog.id === 'permission' && <PermissionDialog action={dialog.action} />}
    </Modal>
  );
}
