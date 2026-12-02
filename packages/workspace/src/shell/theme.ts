// Light/dark preference: follows the OS until the user picks one, persisted
// per device. An external store so every reader updates together.

import { useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';
const KEY = 'evidra.theme';
const listeners = new Set<() => void>();
// the session's choice, which still applies when storage is unavailable
let chosen: Theme | null = null;

const systemTheme = (): Theme =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';

const read = (): Theme => {
  if (chosen) return chosen;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // storage unavailable: fall through to the OS preference
  }
  return systemTheme();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const media =
    typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null;
  media?.addEventListener('change', listener);
  return () => {
    listeners.delete(listener);
    media?.removeEventListener('change', listener);
  };
};

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => 'light' as Theme);
  const setTheme = (next: Theme) => {
    chosen = next;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // not persisted; `chosen` keeps it for this session
    }
    listeners.forEach((l) => l());
  };
  return {
    theme,
    dark: theme === 'dark',
    setTheme,
    toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
  };
}
