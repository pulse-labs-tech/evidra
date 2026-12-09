// Renders the open dialog (one at a time) inside the shared Modal.

import { useMessages } from '@evidra/i18n';
import { Modal } from '@evidra/ui';
import { useState } from 'react';
import { DeleteMeetingDialog } from '../dialogs/delete-meeting';
import { EndMeetingDialog } from '../dialogs/end-meeting';
import { MeetingCoverDialog } from '../dialogs/meeting-cover';
import { NewMeetingDialog } from '../dialogs/new-meeting';
import { NotificationsDialog } from '../dialogs/notifications';
import { ProcessingDialog } from '../dialogs/processing';
import { ResetLocalDataDialog } from '../dialogs/reset-local-data';
import { SearchDialog } from '../dialogs/search';
import { shellMessages } from '../messages/shell';
import { useOpenDialog, useUiActions } from './ui-state';
import { useNarrow } from './use-narrow';

export function DialogHost() {
  const m = useMessages(shellMessages);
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
      title={m.dialogTitles[shown.id]}
      closeLabel={m.closeDialog}
      close={closeDialog}
      mobile={narrow}
    >
      {shown.id === 'new-meeting' && (
        <NewMeetingDialog key={`${shown.mode}|${shown.title}|${shown.url}`} {...shown} />
      )}
      {shown.id === 'search' && <SearchDialog />}
      {shown.id === 'end-meeting' && <EndMeetingDialog />}
      {shown.id === 'processing' && <ProcessingDialog />}
      {shown.id === 'delete-meeting' && (
        <DeleteMeetingDialog meetingId={shown.meetingId} title={shown.title} />
      )}
      {shown.id === 'meeting-cover' && (
        <MeetingCoverDialog key={shown.meetingId} meetingId={shown.meetingId} />
      )}
      {shown.id === 'notifications' && <NotificationsDialog />}
      {shown.id === 'reset-local-data' && <ResetLocalDataDialog />}
    </Modal>
  );
}
