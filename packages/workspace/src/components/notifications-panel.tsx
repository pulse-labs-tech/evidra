// Settings panel for system notifications: the system's answer, a way to turn them on, which
// kinds to send, and a test. They are sent only while Evidra is in the background.

import { useMessages } from '@evidra/i18n';
import { Badge, Button, type Glyph, Heading, Icon, Panel, Switch } from '@evidra/ui';
import { settingsMessages } from '../messages/settings';
import type { NotifyPermission, SystemNotifier } from '../platform';
import { sendTestNotice } from '../shell/notify';
import { type NotifyCategory, setNotifyPrefs, useNotifyPrefs } from '../shell/notify-prefs';
import { useNotifyPermission } from '../shell/use-notify-permission';

const BADGE: Record<NotifyPermission, { tone: 'success' | 'neutral' | 'warning'; icon: Glyph }> = {
  granted: { tone: 'success', icon: 'check' },
  prompt: { tone: 'neutral', icon: 'bell' },
  denied: { tone: 'warning', icon: 'warning' },
  unsupported: { tone: 'warning', icon: 'warning' },
};

export function NotificationsPanel({
  notifier,
  desktop,
  speechModel,
}: {
  notifier: SystemNotifier;
  /** the desktop app: the place to change a blocked permission is the OS, not a browser */
  desktop: boolean;
  /** whether this host downloads a speech model (so that notice is offered) */
  speechModel: boolean;
}) {
  const t = useMessages(settingsMessages).notifications;
  const permission = useNotifyPermission(notifier) ?? 'unsupported';
  const prefs = useNotifyPrefs();
  const badge = BADGE[permission];
  const kinds: NotifyCategory[] = speechModel
    ? ['ready', 'attention', 'model']
    : ['ready', 'attention'];

  return (
    <Panel className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading>{t.title}</Heading>
        <Badge tone={badge.tone} icon={badge.icon}>
          {t.status[permission]}
        </Badge>
      </div>
      <p className="my-3 text-sm leading-6 text-secondary">{t.body}</p>

      {permission === 'prompt' && (
        <Button
          variant="primary"
          icon="bell"
          onClick={() =>
            void notifier.request().then((answer) => {
              // a notice at once shows it works, and where it will appear
              if (answer === 'granted') sendTestNotice(notifier);
            })
          }
        >
          {t.turnOn}
        </Button>
      )}

      {permission === 'denied' && (
        <p role="status" className="flex items-start gap-2 text-sm leading-6">
          <Icon name="warning" className="mt-0.5 shrink-0 text-warning" />
          {t.blocked(desktop ? t.where.desktop : t.where.web)}
        </p>
      )}

      {permission === 'unsupported' && <p className="text-sm leading-6">{t.unsupported}</p>}

      {permission === 'granted' && (
        <>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {kinds.map((kind) => (
              <li key={kind} className="flex items-center justify-between gap-4 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{t.kinds[kind].label}</p>
                  <p className="text-sm leading-5 text-secondary">{t.kinds[kind].hint}</p>
                </div>
                <Switch
                  aria-label={t.kinds[kind].label}
                  checked={prefs[kind]}
                  onChange={(on) => setNotifyPrefs({ [kind]: on })}
                />
              </li>
            ))}
          </ul>
          <p className="mb-4 mt-3 text-xs leading-5 text-secondary">{t.onlyAway}</p>
          <Button variant="secondary" icon="bell" onClick={() => sendTestNotice(notifier)}>
            {t.test}
          </Button>
        </>
      )}
    </Panel>
  );
}
