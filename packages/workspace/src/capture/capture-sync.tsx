// A capture that ends in a real meeting wrote to the repository outside
// TanStack Query; this refreshes the meeting lists once, wherever the user is,
// and hands the new meeting what the recording left: the notes taken while
// recording, and its moments (started, paused, bookmarks, notes, stopped),
// written to the meeting's activity at the times they happened.

import { formatTime } from '@evidra/core';
import { getMessages } from '@evidra/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { keys } from '../data/queries';
import { captureMessages } from '../messages/capture';
import { useServices } from '../services';
import { CaptureContext, DRAFT_NOTES } from './capture-context';
import type { CaptureMoment } from './capture-machine';

/** A moment's line, in the language in use when it is written. */
const momentLine = ({ kind, seconds }: CaptureMoment) => {
  const t = getMessages(captureMessages).moments;
  return kind === 'started' ? t.started : t[kind](formatTime(seconds));
};

export function CaptureSync() {
  const client = useQueryClient();
  const { repository } = useServices();
  const actor = CaptureContext.useActorRef();
  const created = CaptureContext.useSelector((s) => s.context.result?.meetingId ?? null);
  const recorded = CaptureContext.useSelector((s) => s.context.method !== 'upload');
  // the meeting already handed over: an effect run twice must not log twice
  const handed = useRef<string | null>(null);
  useEffect(() => {
    if (!created || handed.current === created) return;
    handed.current = created;
    const moments = recorded ? actor.getSnapshot().context.moments : [];
    void (async () => {
      const draft = recorded ? await repository.getNotes(DRAFT_NOTES) : '';
      if (draft.trim()) {
        await repository.saveNotes(created, draft);
        await repository.saveNotes(DRAFT_NOTES, '');
        client.setQueryData(keys.notes(DRAFT_NOTES), '');
      }
      for (const moment of moments) {
        await repository.logActivity(created, momentLine(moment), moment.at);
      }
      await client.invalidateQueries({ queryKey: keys.activity(created) });
      await client.invalidateQueries({ queryKey: keys.meetings() });
    })();
  }, [created, recorded, actor, client, repository]);
  return null;
}
