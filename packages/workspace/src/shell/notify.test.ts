import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NotifyPermission, SystemNotifier } from '../platform';
import { createBrowserNotifier } from './browser-notifier';
import { notifyIfAway } from './notify';
import { getNotifyPrefs, parseNotifyPrefs, resetNotifyPrefs, setNotifyPrefs } from './notify-prefs';

afterEach(() => {
  resetNotifyPrefs();
  vi.unstubAllGlobals();
});

describe('parseNotifyPrefs', () => {
  it('starts with every kind on and the invitation still to make', () => {
    expect(parseNotifyPrefs(null)).toEqual({
      ready: true,
      attention: true,
      model: true,
      inviteDismissed: false,
    });
  });

  it('keeps what is valid and replaces what is not', () => {
    expect(parseNotifyPrefs('{"ready":false,"model":"yes","inviteDismissed":true}')).toEqual({
      ready: false,
      attention: true,
      model: true,
      inviteDismissed: true,
    });
    expect(parseNotifyPrefs('not json').ready).toBe(true);
    expect(parseNotifyPrefs('[1,2]').attention).toBe(true);
  });

  it('keeps a choice for the session when storage is unavailable', () => {
    setNotifyPrefs({ ready: false });
    expect(getNotifyPrefs().ready).toBe(false);
  });
});

const fakeNotifier = (permission: NotifyPermission, foreground = false) => {
  const show = vi.fn<SystemNotifier['show']>();
  const notifier: SystemNotifier = {
    permission: () => permission,
    request: async () => permission,
    show,
    foreground: () => foreground,
    subscribe: () => () => {},
  };
  return { notifier, show };
};
const notice = { title: 'Transcript ready', body: '“Sync” is ready to read.', tag: 'ready:1' };

describe('notifyIfAway', () => {
  it('shows a notice that is allowed, wanted and useful, and passes on the click', () => {
    const { notifier, show } = fakeNotifier('granted');
    const open = vi.fn<() => void>();
    expect(notifyIfAway(notifier, 'ready', notice, open)).toBe(true);
    expect(show).toHaveBeenCalledWith(notice, open);
  });

  it('says nothing without a notifier, without permission, or while Evidra is in front', () => {
    expect(notifyIfAway(undefined, 'ready', notice)).toBe(false);
    for (const [permission, foreground] of [
      ['prompt', false],
      ['denied', false],
      ['unsupported', false],
      ['granted', true],
    ] as const) {
      const { notifier, show } = fakeNotifier(permission, foreground);
      expect(notifyIfAway(notifier, 'ready', notice)).toBe(false);
      expect(show).not.toHaveBeenCalled();
    }
  });

  it('says nothing for a kind the person turned off, and still says the others', () => {
    setNotifyPrefs({ ready: false });
    const { notifier, show } = fakeNotifier('granted');
    expect(notifyIfAway(notifier, 'ready', notice)).toBe(false);
    expect(notifyIfAway(notifier, 'attention', notice)).toBe(true);
    expect(show).toHaveBeenCalledTimes(1);
  });
});

/** A Notification that records what it was made with, and whose permission a test sets. */
function stubNotification(initial: 'default' | 'granted' | 'denied') {
  const made: { title: string; options: NotificationOptions; onclick: (() => void) | null }[] = [];
  const closed = vi.fn<() => void>();
  class FakeNotification {
    static permission = initial;
    static requestPermission = vi.fn<() => Promise<'granted'>>(async () => {
      FakeNotification.permission = 'granted';
      return 'granted' as const;
    });
    onclick: (() => void) | null = null;
    constructor(
      readonly title: string,
      readonly options: NotificationOptions,
    ) {
      made.push(this);
    }
    close = closed;
  }
  const focus = vi.fn<() => void>();
  const listeners = new Map<string, () => void>();
  vi.stubGlobal('Notification', FakeNotification);
  vi.stubGlobal('window', {
    focus,
    addEventListener: (type: string, l: () => void) => listeners.set(type, l),
    removeEventListener: (type: string) => listeners.delete(type),
  });
  vi.stubGlobal('document', { hasFocus: () => true, visibilityState: 'visible' });
  return { made, closed, focus, listeners, FakeNotification };
}

describe('createBrowserNotifier', () => {
  it('reports no notifications where the API does not exist', async () => {
    vi.stubGlobal('Notification', undefined);
    const notifier = createBrowserNotifier();
    expect(notifier.permission()).toBe('unsupported');
    expect(await notifier.request()).toBe('unsupported');
  });

  it('calls "default" not asked yet, and tells subscribers when the answer comes', async () => {
    const { FakeNotification } = stubNotification('default');
    const notifier = createBrowserNotifier();
    const changed = vi.fn<() => void>();
    notifier.subscribe(changed);
    expect(notifier.permission()).toBe('prompt');
    expect(await notifier.request()).toBe('granted');
    expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalled();
  });

  it('re-reads the permission when the window comes back to the front', () => {
    const { listeners } = stubNotification('denied');
    const changed = vi.fn<() => void>();
    const stop = createBrowserNotifier().subscribe(changed);
    listeners.get('focus')?.();
    expect(changed).toHaveBeenCalledTimes(1);
    stop();
    expect(listeners.has('focus')).toBe(false);
  });

  it('shows nothing unless permission was granted', () => {
    const { made } = stubNotification('denied');
    createBrowserNotifier().show(notice);
    expect(made).toEqual([]);
  });

  it('a click brings the window forward, closes the notice and opens what it is about', () => {
    const { made, closed, focus } = stubNotification('granted');
    const front = vi.fn<() => void>();
    const open = vi.fn<() => void>();
    createBrowserNotifier(front).show(notice, open);
    expect(made[0]).toMatchObject({
      title: 'Transcript ready',
      options: { body: '“Sync” is ready to read.', tag: 'ready:1' },
    });
    made[0]?.onclick?.();
    expect(front).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(closed).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('counts a hidden or unfocused window as away', () => {
    stubNotification('granted');
    const notifier = createBrowserNotifier();
    expect(notifier.foreground()).toBe(true);
    vi.stubGlobal('document', { hasFocus: () => false, visibilityState: 'visible' });
    expect(notifier.foreground()).toBe(false);
    vi.stubGlobal('document', { hasFocus: () => true, visibilityState: 'hidden' });
    expect(notifier.foreground()).toBe(false);
  });
});
