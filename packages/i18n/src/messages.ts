// Typed messages. A message set is a plain object: a string, or a function when
// the words depend on a value (a count, a name). Nothing is parsed at run time,
// so reading a message is a property access, and the type checker does the work
// a runtime check would: a language missing a key, a key English does not have,
// or a function taking other arguments does not compile.

import type { Locale, Localized } from '@evidra/core';
import { getLocale, useLocale } from './locale-store';

type Message = string | ((...args: never[]) => string);
export type MessageTree = { readonly [key: string]: Message | MessageTree };

/** A message set written once per language. */
export type Messages<T extends MessageTree> = Localized<T>;

/**
 * English is written out and gives the set its shape (annotate the parameters of
 * its functions); every other language must match it exactly.
 *
 *     export const homeMessages = defineMessages(
 *       { title: 'Home', meetings: (n: number) => `${n} meetings` },
 *       { vi: { title: 'Trang chủ', meetings: (n) => `${n} cuộc họp` } },
 *     );
 */
export function defineMessages<T extends MessageTree>(
  en: T,
  others: { readonly [L in Exclude<Locale, 'en'>]: NoInfer<T> },
): Messages<T> {
  return { en, ...others };
}

/** The messages in the language the app is in; re-renders when the language changes. */
export const useMessages = <T extends MessageTree>(messages: Messages<T>): T =>
  messages[useLocale()];

/** The same, outside React. */
export const getMessages = <T extends MessageTree>(messages: Messages<T>): T =>
  messages[getLocale()];
