// Which notifications the person wants: a per-device preference, like the theme and the transcript
// size. An external store, so Settings and the dialog that asks stay in step.

import { useSyncExternalStore } from 'react';

export type NotifyPrefs = {
  /** a transcript is ready */
  ready: boolean;
  /** a transcription failed and needs a look */
  attention: boolean;
  /** the speech model finished (or stopped) downloading */
  model: boolean;
  /** "Not now" was chosen on the invitation in the processing dialog: do not ask again */
  inviteDismissed: boolean;
};

export type NotifyCategory = 'ready' | 'attention' | 'model';

const DEFAULTS: NotifyPrefs = { ready: true, attention: true, model: true, inviteDismissed: false };
const KEY = 'evidra.notifications';
const listeners = new Set<() => void>();
// the session's choice, which still applies when storage is unavailable
let current: NotifyPrefs | null = null;

const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback);

/** What storage holds, with anything missing or malformed replaced by its default. */
export function parseNotifyPrefs(raw: string | null): NotifyPrefs {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    const o =
      typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    return {
      ready: flag(o.ready, DEFAULTS.ready),
      attention: flag(o.attention, DEFAULTS.attention),
      model: flag(o.model, DEFAULTS.model),
      inviteDismissed: flag(o.inviteDismissed, DEFAULTS.inviteDismissed),
    };
  } catch {
    return DEFAULTS;
  }
}

/** The current preferences; the same object until they change. */
export function getNotifyPrefs(): NotifyPrefs {
  if (current) return current;
  try {
    current = parseNotifyPrefs(localStorage.getItem(KEY));
  } catch {
    current = DEFAULTS;
  }
  return current;
}

export function setNotifyPrefs(patch: Partial<NotifyPrefs>) {
  current = { ...getNotifyPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // not persisted; `current` keeps it for this session
  }
  listeners.forEach((l) => l());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useNotifyPrefs = () => useSyncExternalStore(subscribe, getNotifyPrefs, () => DEFAULTS);

/** Forgets the cached copy (tests). */
export const resetNotifyPrefs = () => {
  current = null;
};
