// The languages the app is written in, and how one is chosen from what a person
// prefers. Pure: reading `navigator` or storage belongs to @evidra/i18n.

/** Add a language here and the type checker lists every message set that lacks it. */
export const LOCALES = ['en', 'vi'] as const;
export type Locale = (typeof LOCALES)[number];

/** Used when none of a person's languages is one of ours. */
export const DEFAULT_LOCALE: Locale = 'en';

/** A value for each language; the type checker rejects one that is missing. */
export type Localized<T> = Readonly<Record<Locale, T>>;

/** Each language in its own words: a language picker never translates them. */
export const LOCALE_NAMES: Localized<string> = { en: 'English', vi: 'Tiếng Việt' };

/** The tag `Intl` formats with: dates, times and numbers follow the language's usual region. */
export const INTL_TAGS: Localized<string> = { en: 'en-US', vi: 'vi-VN' };

export const isLocale = (value: unknown): value is Locale =>
  (LOCALES as readonly unknown[]).includes(value);

/**
 * The first of our languages among a person's, which come most preferred first
 * (`navigator.languages`). "vi-VN", "vi_VN" and "VI" are all Vietnamese; a region
 * we know nothing about ("fr-CA") is skipped in favour of the next language they
 * listed, not of English.
 */
export function matchLocale(
  preferred: readonly string[],
  fallback: Locale = DEFAULT_LOCALE,
): Locale {
  for (const tag of preferred) {
    const language = tag.split(/[-_]/, 1)[0]?.toLowerCase();
    if (isLocale(language)) return language;
  }
  return fallback;
}
