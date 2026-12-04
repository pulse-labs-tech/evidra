// Where the desktop app is downloaded from. Each installer always has the same name
// on the `desktop-latest` release, which .github/workflows/desktop-latest.yml
// refreshes each time a desktop release is published, so these links are always the
// newest version and never need a new build of the web app or the extension.
// The file names here are the ones that workflow uploads: change both together.

const RELEASES = 'https://github.com/pulse-labs-tech/evidra/releases';
const LATEST = `${RELEASES}/download/desktop-latest`;

export type DesktopOs = 'windows' | 'mac' | 'macIntel' | 'linux';

export interface DesktopDownload {
  os: DesktopOs;
  /** "Windows", "macOS (Apple silicon)" … */
  label: string;
  url: string;
  /** What the computer needs, one line. */
  requirements: string;
}

export const DESKTOP_DOWNLOADS: Record<DesktopOs, DesktopDownload> = {
  windows: {
    os: 'windows',
    label: 'Windows',
    url: `${LATEST}/Evidra-Setup.exe`,
    requirements: 'Windows 10/11, 64-bit',
  },
  mac: {
    os: 'mac',
    label: 'macOS',
    url: `${LATEST}/Evidra-mac-arm64.dmg`,
    requirements: 'macOS 13 or newer, Apple silicon (M1 and later)',
  },
  macIntel: {
    os: 'macIntel',
    label: 'macOS (Intel)',
    url: `${LATEST}/Evidra-mac-x64.dmg`,
    requirements: 'macOS 13 or newer, Intel Mac',
  },
  linux: {
    os: 'linux',
    label: 'Linux',
    url: `${LATEST}/Evidra-linux-x86_64.AppImage`,
    requirements: 'Linux x86-64 (AppImage)',
  },
};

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
