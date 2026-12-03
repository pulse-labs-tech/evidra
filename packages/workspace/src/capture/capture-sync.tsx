// A capture that ends in a real meeting wrote to the repository outside
// TanStack Query; this refreshes the meeting lists once, wherever the user is.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { keys } from '../data/queries';
import { CaptureContext } from './capture-context';

export function CaptureSync() {
  const client = useQueryClient();
  const created = CaptureContext.useSelector((s) =>
    s.context.result && !s.context.result.sample ? s.context.result.meetingId : null,
  );
  useEffect(() => {
    if (created) void client.invalidateQueries({ queryKey: keys.meetings() });
  }, [created, client]);
  return null;
}
