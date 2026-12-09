// Asked at the moment it matters: while a transcript is being made, which takes a while, the
// processing dialog offers a notification for when it is done. One click grants the permission
// (the browser or system prompt comes from that click); "Not now" is remembered and not asked again.

import { useMessages } from '@evidra/i18n';
import { Button, Icon } from '@evidra/ui';
import { dialogMessages } from '../messages/dialogs';
import { useServices } from '../services';
import { sendTestNotice } from '../shell/notify';
import { setNotifyPrefs, useNotifyPrefs } from '../shell/notify-prefs';
import { useNotifyPermission } from '../shell/use-notify-permission';

export function NotifyInvite() {
  const t = useMessages(dialogMessages).processing.invite;
  const notifier = useServices().platform.notifier;
  const permission = useNotifyPermission(notifier);
  const prefs = useNotifyPrefs();

  if (!notifier) return null;

  if (permission === 'granted') {
    // answered: say it is set, unless they turned this kind off in Settings
    return prefs.ready ? (
      <p role="status" className="mb-4 flex items-start gap-2 text-sm leading-6 text-secondary">
        <Icon name="check" className="mt-0.5 shrink-0 text-success" />
        {t.on}
      </p>
    ) : null;
  }
  if (permission !== 'prompt' || prefs.inviteDismissed) return null;

  return (
    <div className="mb-4 flex gap-3 rounded-lg border border-line bg-subtle/60 p-4">
      <span
        aria-hidden="true"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-subtle text-accent"
      >
        <Icon name="bell" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{t.title}</p>
        <p className="mt-1 text-sm leading-6 text-secondary">{t.body}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="primary"
            onClick={() =>
              void notifier.request().then((answer) => {
                if (answer === 'granted') sendTestNotice(notifier);
              })
            }
          >
            {t.turnOn}
          </Button>
          <Button onClick={() => setNotifyPrefs({ inviteDismissed: true })}>{t.notNow}</Button>
        </div>
      </div>
    </div>
  );
}
