// The app's language: the person's choice, or the system's until they make one.
// An external store, like the theme, with two differences that keep it smooth:
//
// - It resolves once, synchronously, the first time anything asks. The first
//   render is therefore already in the right language: no flash of English, no
//   second render, no dictionary to fetch (both languages ship in the bundle).
// - The result is cached, so a read is a property access: nothing touches
//   storage or `navigator` while components render.
//
// Only a *choice* is saved. Without one the language follows the system, and a
// changed system language (`languagechange`) is picked up live where the page
// reads it from `navigator` (web, extension popup). The desktop app is given the
// operating system's list once, at start, so it follows a change on the next launch.

import { isLocale, type Locale, matchLocale } from '@evidra/core';
import { useSyncExternalStore } from 'react';

export type LocalePreference = Locale | 'system';

const KEY = 'evidra.locale';

type State = { readonly preference: LocalePreference; readonly locale: Locale };

// Languages the host reports instead of `navigator.languages` (the desktop app
// passes the operating system's list, which Chromium narrows to the locale
// packs it ships).
let systemLanguages: readonly string[] | null = null;

const browserLanguages = (): readonly string[] =>
  typeof navigator === 'undefined'
    ? []
    : navigator.languages?.length
      ? navigator.languages
      : [navigator.language];

const systemLocale = () => matchLocale(systemLanguages ?? browserLanguages());

const savedChoice = (): Locale | null => {
  try {
    const saved = localStorage.getItem(KEY);
    return isLocale(saved) ? saved : null;
  } catch {
    // storage unavailable: nothing was chosen that we can see
    return null;
  }
};

const resolve = (): State => {
  const choice = savedChoice();
  return choice
    ? { preference: choice, locale: choice }
    : { preference: 'system', locale: systemLocale() };
};

let state: State | undefined;
const current = () => (state ??= resolve());

const listeners = new Set<() => void>();

/** Screen readers and hyphenation read the page's language from <html lang>. */
const writeDocumentLanguage = (locale: Locale) => {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
};

const commit = (next: State) => {
  const prev = current();
  if (next.preference === prev.preference && next.locale === prev.locale) return;
  state = next;
  writeDocumentLanguage(next.locale);
  for (const listener of listeners) listener();
};

const followSystem = () => {
  if (current().preference === 'system') commit({ preference: 'system', locale: systemLocale() });
};

const onStorage = (event: StorageEvent) => {
  // another tab chose (or cleared) a language; null is storage.clear()
  if (event.key === KEY || event.key === null) commit(resolve());
};

/** Listens to the window while something is listening to us, and to nothing otherwise. */
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  if (listeners.size === 1) {
    addEventListener('languagechange', followSystem);
    addEventListener('storage', onStorage);
    // the system may have changed while nobody was listening
    followSystem();
  }
  writeDocumentLanguage(current().locale);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      removeEventListener('languagechange', followSystem);
      removeEventListener('storage', onStorage);
    }
  };
};

/**
 * Call once before the first render. Resolves the language and sets <html lang>,
 * so the page is correct from its first paint; `languages` replaces
 * `navigator.languages` where the host knows better (the desktop app's system list).
 */
export function bootLocale(languages?: readonly string[]): Locale {
  systemLanguages = languages?.length ? languages : null;
  state = undefined;
  const { locale } = current();
  writeDocumentLanguage(locale);
  return locale;
}

/** The language now, for code outside React (messages built in a callback or a service). */
export const getLocale = (): Locale => current().locale;

/** Switches language at once, and keeps the choice on this device; 'system' forgets it. */
export function setLocalePreference(preference: LocalePreference) {
  // first, while storage still holds what the page started with: the change is
  // compared with that, and a store nobody has read yet resolves from it
  commit({ preference, locale: preference === 'system' ? systemLocale() : preference });
  try {
    if (preference === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, preference);
  } catch {
    // not saved; the choice still holds until the page closes
  }
}

const getPreference = (): LocalePreference => current().preference;

/** The language the app is in. A string, so a component re-renders only when it changes. */
export const useLocale = (): Locale => useSyncExternalStore(subscribe, getLocale, getLocale);

/** What was chosen: a language, or 'system'. For the picker in Settings. */
export const useLocalePreference = (): LocalePreference =>
  useSyncExternalStore(subscribe, getPreference, getPreference);
