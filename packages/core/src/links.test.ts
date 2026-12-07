import { describe, expect, it } from 'vitest';
import { DESKTOP_DOWNLOADS, desktopDownload, detectDesktopOs } from './links';
import { LOCALES } from './locale';

const ua = {
  win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
  android:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  chromeos:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
};

describe('detectDesktopOs', () => {
  it('recognises the three desktop systems', () => {
    expect(detectDesktopOs(ua.win)).toBe('windows');
    expect(detectDesktopOs(ua.mac)).toBe('mac');
    expect(detectDesktopOs(ua.linux)).toBe('linux');
  });

  it('tells an iPad in desktop mode (a Mac user agent with a touch screen) from a Mac', () => {
    expect(detectDesktopOs(ua.mac, 5)).toBe('windows');
    expect(detectDesktopOs(ua.mac, 0)).toBe('mac');
  });

  it('falls back to Windows where no desktop app exists for the device', () => {
    expect(detectDesktopOs(ua.android)).toBe('windows');
    expect(detectDesktopOs(ua.iphone)).toBe('windows');
    expect(detectDesktopOs(ua.chromeos)).toBe('windows');
    expect(detectDesktopOs('')).toBe('windows');
  });
});

describe('DESKTOP_DOWNLOADS', () => {
  const files = Object.values(DESKTOP_DOWNLOADS).flatMap((d) => [
    d.url,
    ...d.others.map((o) => o.url),
  ]);

  it('points every file at its own name on the desktop-latest release', () => {
    expect(new Set(files).size).toBe(4);
    for (const url of files) expect(url).toContain('/releases/download/desktop-latest/');
  });

  it('offers one Linux file, the .deb, which a double-click installs', () => {
    expect(DESKTOP_DOWNLOADS.linux.url).toMatch(/.deb$/);
    expect(DESKTOP_DOWNLOADS.linux.others).toEqual([]);
  });
});

describe('desktopDownload', () => {
  it('gives every system install steps in every language, since no installer is signed yet', () => {
    for (const locale of LOCALES) {
      for (const os of ['windows', 'mac', 'linux'] as const) {
        const d = desktopDownload(os, locale);
        expect(d.steps.length).toBeGreaterThan(20);
        expect(d.requirements).not.toBe('');
        expect(d.url).toBe(DESKTOP_DOWNLOADS[os].url);
      }
    }
  });

  it('words the other files in the person’s language, with the same links', () => {
    expect(desktopDownload('mac', 'en').others).toEqual([
      { label: 'Intel Mac', url: DESKTOP_DOWNLOADS.mac.others[0]!.url },
    ]);
    expect(desktopDownload('mac', 'vi').others[0]!.label).toBe('Mac Intel');
  });
});
