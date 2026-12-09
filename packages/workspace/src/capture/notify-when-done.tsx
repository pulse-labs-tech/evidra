// Tells the person, through the system, that a transcription ended while they were elsewhere: a
// transcript that is ready (a click opens it) or one that stopped (a click shows why). It
// listens to the capture actor directly, so it never re-renders, and says nothing when the
// person stopped it themselves or is looking at Evidra (the bell and the dialog say it there).

import { getMessages } from '@evidra/i18n';
import { useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { commonMessages } from '../messages/common';
import { notifyMessages } from '../messages/notify';
import { useServices } from '../services';
import { notifyIfAway } from '../shell/notify';
import { useUiActions } from '../shell/ui-state';
import { cancelled } from './capture-machine';
import { CaptureContext } from './capture-context';

export function NotifyWhenDone() {
  const { platform } = useServices();
  const actor = CaptureContext.useActorRef();
  const router = useRouter();
  const { openDialog } = useUiActions();

  useEffect(() => {
    const notifier = platform.notifier;
    if (!notifier) return;
    let before = actor.getSnapshot();
    const subscription = actor.subscribe((now) => {
      const was = before;
      before = now;
      if (!was.matches('processing')) return;
      const meeting = now.context.title || getMessages(commonMessages).yourMeeting;
      if (now.matches('ready') && now.context.result) {
        const meetingId = now.context.result.meetingId;
        const t = getMessages(notifyMessages).ready;
        notifyIfAway(
          notifier,
          'ready',
          { title: t.title, body: t.body(meeting), tag: `ready:${meetingId}` },
          () => void router.navigate({ to: '/meetings/$meetingId', params: { meetingId } }),
        );
      } else if (now.matches('failed') && now.context.error !== cancelled()) {
        const t = getMessages(notifyMessages).failed;
        notifyIfAway(
          notifier,
          'attention',
          { title: t.title, body: t.body(meeting), tag: `failed:${meeting}` },
          () => openDialog({ id: 'processing' }),
        );
      }
    });
    return () => subscription.unsubscribe();
  }, [actor, platform, router, openDialog]);

  return null;
}
