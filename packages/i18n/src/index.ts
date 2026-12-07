// @evidra/i18n — which language the app is in, and typed messages in it.
// The language model itself (Locale, matchLocale) is in @evidra/core; this
// package is the browser side: reading, saving and following the choice.

export {
  bootLocale,
  getLocale,
  type LocalePreference,
  setLocalePreference,
  useLocale,
  useLocalePreference,
} from './locale-store';
export {
  defineMessages,
  getMessages,
  type Messages,
  type MessageTree,
  useMessages,
} from './messages';
