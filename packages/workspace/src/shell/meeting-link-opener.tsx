// A meeting link from the browser extension opens "New meeting" with the
// meeting that is open in the browser filled in (desktop only). During a
// recording or a transcription that dialog points to it instead.

import { useEffect } from 'react';
import { useServices } from '../services';
import { useUiActions } from './ui-state';

export function MeetingLinkOpener() {
  const { platform } = useServices();
  const { openDialog } = useUiActions();
  useEffect(() => {
    const link = platform.meetingLink;
    if (!link) return;
    const open = ({ title, url }: { title?: string; url?: string }) =>
      openDialog({ id: 'new-meeting', mode: 'record', title, url });
    let active = true;
    void link.take().then((first) => {
      if (active && first) open(first);
    });
    const unsubscribe = link.subscribe(open);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [platform, openDialog]);
  return null;
}
