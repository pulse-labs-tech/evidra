// Where the desktop app is downloaded from. Each installer always has the same name
// on the `desktop-latest` release, which .github/workflows/desktop-latest.yml
// refreshes each time a desktop release is published, so these links are always the
// newest version and never need a new build of the web app or the extension.
// The file names here are the ones that workflow uploads: change both together.

import type { Locale, Localized } from './locale';

const RELEASES = 'https://github.com/pulse-labs-tech/evidra/releases';
const LATEST = `${RELEASES}/download/desktop-latest`;

export type DesktopOs = 'windows' | 'mac' | 'linux';

export interface DesktopFile {
  /** "Intel Mac" … */
  label: string;
  url: string;
}

export interface DesktopDownload {
  os: DesktopOs;
  /** "Windows", "macOS", "Linux" */
  label: string;
  /** The file most people on that system want. */
  url: string;
  /** What the computer needs, one line. */
  requirements: string;
  /** How to install it once downloaded: none of these installers is code-signed yet. */
  steps: string;
  /** Other files for the same system (another CPU, another package format). */
  others: DesktopFile[];
}

/** The files, which do not depend on the language. */
export const DESKTOP_DOWNLOADS: Record<
  DesktopOs,
  { url: string; others: { url: string; label: Localized<string> }[] }
> = {
  windows: { url: `${LATEST}/Evidra-Setup.exe`, others: [] },
  mac: {
    url: `${LATEST}/Evidra-mac-arm64.dmg`,
    others: [{ url: `${LATEST}/Evidra-mac-x64.dmg`, label: { en: 'Intel Mac', vi: 'Mac Intel' } }],
  },
  linux: { url: `${LATEST}/Evidra-linux-amd64.deb`, others: [] },
};

/** What a person reads about each installer. */
const COPY: Record<DesktopOs, Localized<{ label: string; requirements: string; steps: string }>> = {
  windows: {
    en: {
      label: 'Windows',
      requirements: 'Windows 10/11, 64-bit',
      steps: 'Run the installer. If Windows protects your PC, choose More info, then Run anyway.',
    },
    vi: {
      label: 'Windows',
      requirements: 'Windows 10/11, 64 bit',
      steps:
        'Chạy trình cài đặt. Nếu Windows chặn, chọn Thông tin khác (More info), rồi chọn Vẫn chạy (Run anyway).',
    },
  },
  mac: {
    en: {
      label: 'macOS',
      requirements: 'macOS 13 or newer, Apple silicon (M1 and later)',
      steps:
        'Open the .dmg and drag Evidra to Applications. The first time, open System Settings, Privacy & Security, and choose Open Anyway.',
    },
    vi: {
      label: 'macOS',
      requirements: 'macOS 13 trở lên, chip Apple (M1 trở lên)',
      steps:
        'Mở tệp .dmg và kéo Evidra vào Applications. Lần đầu, mở Cài đặt hệ thống, vào Quyền riêng tư & Bảo mật, rồi chọn Vẫn mở (Open Anyway).',
    },
  },
  linux: {
    en: {
      label: 'Linux',
      requirements: 'Ubuntu, Debian, Linux Mint and other .deb systems, x86-64',
      steps:
        'Double-click the downloaded file to install it, or run sudo apt install ./Evidra-linux-amd64.deb in a terminal.',
    },
    vi: {
      label: 'Linux',
      requirements: 'Ubuntu, Debian, Linux Mint và các hệ thống dùng .deb khác, x86-64',
      steps:
        'Nhấp đúp vào tệp vừa tải để cài, hoặc chạy sudo apt install ./Evidra-linux-amd64.deb trong terminal.',
    },
  },
};

/** The installer for a system, described in the person's language. */
export const desktopDownload = (os: DesktopOs, locale: Locale): DesktopDownload => ({
  os,
  ...COPY[os][locale],
  url: DESKTOP_DOWNLOADS[os].url,
  others: DESKTOP_DOWNLOADS[os].others.map((o) => ({ url: o.url, label: o.label[locale] })),
});

/**
 * The system a browser's user-agent string describes; Windows when it is none of the others
 * (phones and tablets have no desktop app). `maxTouchPoints` (navigator.maxTouchPoints) tells an
 * iPad, whose desktop mode sends a Mac user agent, from a Mac.
 */
export function detectDesktopOs(userAgent: string, maxTouchPoints = 0): DesktopOs {
  if (/iPhone|iPad|iPod|Android|CrOS/i.test(userAgent)) return 'windows';
  if (/Macintosh|Mac OS X/i.test(userAgent)) return maxTouchPoints > 1 ? 'windows' : 'mac';
  if (/Linux|X11/i.test(userAgent)) return 'linux';
  return 'windows';
}

/** Direct download of the newest Windows installer. */
export const DESKTOP_DOWNLOAD_URL = DESKTOP_DOWNLOADS.windows.url;

/** The `desktop-latest` release page: every platform's file in one place. */
export const DESKTOP_LATEST_URL = `${RELEASES}/tag/desktop-latest`;

/** All desktop releases, with notes. */
export const DESKTOP_RELEASES_URL = RELEASES;
