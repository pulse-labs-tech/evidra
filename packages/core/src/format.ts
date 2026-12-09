// Display formatting. Pure functions; `now` is injectable so tests are stable.
// Dates, times and day names come from Intl, so a new language needs no words
// here; only the duration units (Intl's "hr" is not what we write) are ours.

import { INTL_TAGS, type Locale, type Localized } from './locale';

const two = (n: number) => String(n).padStart(2, '0');

/** 154 → "02:34"; from an hour up, 3725 → "01:02:05" */
export const formatTime = (totalSeconds: number) => {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const clock = `${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return hours ? `${two(hours)}:${clock}` : clock;
};

const DATE_STYLES = {
  /** "9:00 AM" · "09:00" */
  time: { hour: 'numeric', minute: '2-digit' },
  /** "Nov 25" · "25 thg 11" */
  shortDate: { month: 'short', day: 'numeric' },
  /** "Tuesday" · "Thứ Ba" */
  weekday: { weekday: 'long' },
  /** "December 1" · "1 tháng 12" */
  longDate: { month: 'long', day: 'numeric' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export type DateStyle = keyof typeof DATE_STYLES;

// An Intl formatter costs far more to build than to use, and a list of meetings
// formats dozens of dates: one per language and style, made on first use.
const dateFormats = new Map<string, Intl.DateTimeFormat>();
const dayWords = new Map<Locale, Intl.RelativeTimeFormat>();

export const formatDate = (date: Date, locale: Locale, style: DateStyle) => {
  const key = `${locale}:${style}`;
  let format = dateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(INTL_TAGS[locale], DATE_STYLES[style]);
    dateFormats.set(key, format);
  }
  return format.format(date);
};

/** "today" · "hôm qua", capitalised for the start of a line. */
const dayWord = (days: 0 | -1, locale: Locale) => {
  let words = dayWords.get(locale);
  if (!words) {
    words = new Intl.RelativeTimeFormat(INTL_TAGS[locale], { numeric: 'auto' });
    dayWords.set(locale, words);
  }
  const word = words.format(days, 'day');
  return word.charAt(0).toLocaleUpperCase(INTL_TAGS[locale]) + word.slice(1);
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Today, 9:00 AM" · "Yesterday, 2:00 PM" · "Nov 25, 3:30 PM" · "Hôm nay, 09:00" */
export const formatMeetingDate = (iso: string, locale: Locale, now = new Date()) => {
  const d = new Date(iso);
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  const time = formatDate(d, locale, 'time');
  if (days === 0) return `${dayWord(0, locale)}, ${time}`;
  if (days === 1) return `${dayWord(-1, locale)}, ${time}`;
  return `${formatDate(d, locale, 'shortDate')}, ${time}`;
};

const DURATION_UNITS: Localized<{ hour: string; minute: string }> = {
  en: { hour: 'h', minute: 'min' },
  vi: { hour: 'giờ', minute: 'phút' },
};

/** 42 → "42 min" · 60 → "1 h" · 160 → "2 h 40 min" · "2 giờ 40 phút" */
export const formatDuration = (totalMinutes: number, locale: Locale) => {
  const { hour, minute } = DURATION_UNITS[locale];
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${m} ${minute}`;
  return m % 60 ? `${Math.floor(m / 60)} ${hour} ${m % 60} ${minute}` : `${m / 60} ${hour}`;
};

/** The platform's shortcut modifier label: "⌘" on Apple devices, "Ctrl" elsewhere. */
export const modKey = () =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl';

export const firstName = (fullName: string) => fullName.trim().split(/\s+/)[0] ?? fullName;

const languageNames = new Map<Locale, Intl.DisplayNames>();

/**
 * A language's name in the language in use, from Intl, so a new speech language needs no words:
 * `languageName('en', 'vi')` is "Tiếng Anh", `languageName('vi', 'en')` is "Vietnamese". A code
 * Intl does not know comes back as itself.
 */
export const languageName = (code: string, locale: Locale) => {
  let names = languageNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames(INTL_TAGS[locale], { type: 'language' });
    languageNames.set(locale, names);
  }
  try {
    const name = names.of(code) ?? code;
    return name.charAt(0).toLocaleUpperCase(INTL_TAGS[locale]) + name.slice(1);
  } catch {
    return code;
  }
};
