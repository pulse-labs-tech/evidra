// When Evidra tells the person something through the system: only if they allowed it, chose this
// kind of notice, and are looking at something else. In the app, the toast and the bell say it.

import { getMessages } from '@evidra/i18n';
import { notifyMessages } from '../messages/notify';
import type { SystemNotice, SystemNotifier } from '../platform';
import { getNotifyPrefs, type NotifyCategory } from './notify-prefs';

/** Shows `notice` when it is wanted and useful; returns whether it was shown. */
export function notifyIfAway(
  notifier: SystemNotifier | undefined,
  category: NotifyCategory,
  notice: SystemNotice,
  onOpen?: () => void,
): boolean {
  if (!notifier || notifier.permission() !== 'granted') return false;
  if (!getNotifyPrefs()[category] || notifier.foreground()) return false;
  notifier.show(notice, onOpen);
  return true;
}

/** The first notice after the person turns notifications on, and the one "Send a test" makes. */
export function sendTestNotice(notifier: SystemNotifier) {
  const t = getMessages(notifyMessages).test;
  notifier.show({ title: t.title, body: t.body, tag: 'test' });
}
