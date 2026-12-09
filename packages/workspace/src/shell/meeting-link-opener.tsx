// A meeting link from the browser extension opens the session screen with the
// meeting that is open in the browser filled in (desktop only). During a
// recording or a transcription that screen shows it instead.

import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useServices } from '../services';

export function MeetingLinkOpener() {
  const { platform } = useServices();
  const navigate = useNavigate();
  useEffect(() => {
    const link = platform.meetingLink;
    if (!link) return;
    const open = ({ title, url }: { title?: string; url?: string }) =>
      void navigate({ to: '/capture/live', search: { title, url } });
    let active = true;
    void link.take().then((first) => {
      if (active && first) open(first);
    });
    const unsubscribe = link.subscribe(open);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [platform, navigate]);
  return null;
}
