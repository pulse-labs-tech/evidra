import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, isLocale, LOCALES, matchLocale } from './locale';

describe('matchLocale', () => {
  it('picks a language by its first subtag, whatever the region or spelling', () => {
    expect(matchLocale(['vi'])).toBe('vi');
    expect(matchLocale(['vi-VN'])).toBe('vi');
    expect(matchLocale(['vi_VN'])).toBe('vi');
    expect(matchLocale(['VI-vn'])).toBe('vi');
    expect(matchLocale(['en-GB'])).toBe('en');
  });

  it('walks the person’s languages in order, skipping those we do not have', () => {
    expect(matchLocale(['fr-FR', 'vi', 'en'])).toBe('vi');
    expect(matchLocale(['en-US', 'vi-VN'])).toBe('en');
    expect(matchLocale(['de', 'ja', 'vi-VN'])).toBe('vi');
  });

  it('falls back when none is ours, or when there is nothing to read', () => {
    expect(matchLocale(['fr-FR', 'ja'])).toBe(DEFAULT_LOCALE);
    expect(matchLocale([])).toBe(DEFAULT_LOCALE);
    expect(matchLocale(['fr'], 'vi')).toBe('vi');
  });

  it('ignores tags that are not languages', () => {
    expect(matchLocale(['', '*', '-', 'vie', 'viet'])).toBe(DEFAULT_LOCALE);
  });
});

describe('isLocale', () => {
  it('accepts only our languages, exactly', () => {
    for (const locale of LOCALES) expect(isLocale(locale)).toBe(true);
    expect(isLocale('vi-VN')).toBe(false);
    expect(isLocale('EN')).toBe(false);
    expect(isLocale(null)).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
