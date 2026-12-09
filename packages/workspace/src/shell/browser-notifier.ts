// Notifications through the Notification API, which the browser and the Electron renderer both
// have: a toast on Windows, the Notification Centre on macOS, libnotify on Linux. Evidra asks
// only when a click says to (never on load), and shows a notice only while it is in the
// background (see notify.ts).

import type { NotifyPermission, SystemNotifier } from '../platform';

const supported = () => typeof Notification !== 'undefined';

const permission = (): NotifyPermission => {
  if (!supported()) return 'unsupported';
  return Notification.permission === 'default' ? 'prompt' : Notification.permission;
};

/**
 * `bringToFront` raises the window when a notice is clicked (the desktop app has to ask its main
 * process; a browser tab can focus itself).
 */
export function createBrowserNotifier(bringToFront?: () => void): SystemNotifier {
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((l) => l());
  return {
    permission,
    async request() {
      if (!supported()) return 'unsupported';
      try {
        await Notification.requestPermission();
      } catch {
        // an old callback-only browser, or a blocked prompt: the permission says what happened
      }
      changed();
      return permission();
    },
    show(notice, onOpen) {
      if (permission() !== 'granted') return;
      try {
        const shown = new Notification(notice.title, { body: notice.body, tag: notice.tag });
        shown.onclick = () => {
          bringToFront?.();
          window.focus();
          shown.close();
          onOpen?.();
        };
      } catch {
        // some systems refuse a notice (a locked-down policy, a missing service): nothing to do
      }
    },
    foreground: () => document.hasFocus() && document.visibilityState === 'visible',
    subscribe(listener) {
      listeners.add(listener);
      // the person may change it in the browser's or the OS's settings and come back
      window.addEventListener('focus', listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener('focus', listener);
      };
    },
  };
}
