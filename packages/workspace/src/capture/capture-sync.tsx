// A capture that ends in a real meeting wrote to the repository outside
// TanStack Query; this refreshes the meeting lists once, wherever the user is,
// and moves the notes taken while recording onto the new meeting.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { keys } from '../data/queries';
import { useServices } from '../services';
import { CaptureContext, DRAFT_NOTES } from './capture-context';

export function CaptureSync() {
  const client = useQueryClient();
  const { repository } = useServices();
  const created = CaptureContext.useSelector((s) =>
    s.context.result && !s.context.result.sample ? s.context.result.meetingId : null,
  );
  const recorded = CaptureContext.useSelector((s) => s.context.method !== 'upload');
  useEffect(() => {
    if (!created) return;
    void (async () => {
      const draft = recorded ? await repository.getNotes(DRAFT_NOTES) : '';
      if (draft.trim()) {
        await repository.saveNotes(created, draft);
        await repository.saveNotes(DRAFT_NOTES, '');
        client.setQueryData(keys.notes(DRAFT_NOTES), '');
      }
      await client.invalidateQueries({ queryKey: keys.meetings() });
    })();
  }, [created, recorded, client, repository]);
  return null;
}
