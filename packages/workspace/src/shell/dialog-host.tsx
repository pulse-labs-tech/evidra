// Renders the open dialog (one at a time) inside the shared Modal.

import { Modal } from '@evidra/ui';
import { useState } from 'react';
import { DeleteMeetingDialog } from '../dialogs/delete-meeting';
import { EndMeetingDialog } from '../dialogs/end-meeting';
import { ProcessingDialog } from '../dialogs/processing';
import { NewMeetingDialog } from '../dialogs/new-meeting';
import { NotificationsDialog } from '../dialogs/notifications';
import { ResetLocalDataDialog } from '../dialogs/reset-local-data';
import { SearchDialog } from '../dialogs/search';
import { type Dialog, useOpenDialog, useUiActions } from './ui-state';
import { useNarrow } from './use-narrow';

const TITLES: Record<Dialog['id'], string> = {
  'new-meeting': 'New meeting',
  search: 'Search workspace',
  'end-meeting': 'End this meeting?',
  processing: 'Preparing your transcript',
  'delete-meeting': 'Delete this meeting?',
  notifications: 'Notifications',
  'reset-local-data': 'Delete all meetings?',
};

export function DialogHost() {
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
    <Modal open={dialog !== null} title={TITLES[shown.id]} close={closeDialog} mobile={narrow}>
      {shown.id === 'new-meeting' && (
        <NewMeetingDialog key={`${shown.title}|${shown.url}`} {...shown} />
      )}
      {shown.id === 'search' && <SearchDialog />}
      {shown.id === 'end-meeting' && <EndMeetingDialog />}
      {shown.id === 'processing' && <ProcessingDialog />}
      {shown.id === 'delete-meeting' && (
        <DeleteMeetingDialog meetingId={shown.meetingId} title={shown.title} />
      )}
      {shown.id === 'notifications' && <NotificationsDialog />}
      {shown.id === 'reset-local-data' && <ResetLocalDataDialog />}
    </Modal>
  );
}
