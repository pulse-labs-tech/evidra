import { describe, expect, it } from 'vitest';
import { DESKTOP_DOWNLOADS, detectDesktopOs } from './links';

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
  it('points every system at its own file on the desktop-latest release', () => {
    const urls = Object.values(DESKTOP_DOWNLOADS).map((d) => d.url);
    expect(new Set(urls).size).toBe(4);
    for (const url of urls) expect(url).toContain('/releases/download/desktop-latest/');
  });
});
