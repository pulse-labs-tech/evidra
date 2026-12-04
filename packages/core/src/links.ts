// Where the desktop app is downloaded from. Each installer always has the same name
// on the `desktop-latest` release, which .github/workflows/desktop-latest.yml
// refreshes each time a desktop release is published, so these links are always the
// newest version and never need a new build of the web app or the extension.
// The file names here are the ones that workflow uploads: change both together.

const RELEASES = 'https://github.com/pulse-labs-tech/evidra/releases';
const LATEST = `${RELEASES}/download/desktop-latest`;

export type DesktopOs = 'windows' | 'mac' | 'linux';

export interface DesktopFile {
  /** "Intel Mac", "AppImage" … */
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

export const DESKTOP_DOWNLOADS: Record<DesktopOs, DesktopDownload> = {
  windows: {
    os: 'windows',
    label: 'Windows',
    url: `${LATEST}/Evidra-Setup.exe`,
    requirements: 'Windows 10/11, 64-bit',
    steps: 'Run the installer. If Windows protects your PC, choose More info, then Run anyway.',
    others: [],
  },
  mac: {
    os: 'mac',
    label: 'macOS',
    url: `${LATEST}/Evidra-mac-arm64.dmg`,
    requirements: 'macOS 13 or newer, Apple silicon (M1 and later)',
    steps:
      'Open the .dmg and drag Evidra to Applications. The first time, open System Settings, Privacy & Security, and choose Open Anyway.',
    others: [{ label: 'Intel Mac', url: `${LATEST}/Evidra-mac-x64.dmg` }],
  },
  linux: {
    os: 'linux',
    label: 'Linux',
    url: `${LATEST}/Evidra-linux-amd64.deb`,
    requirements: 'Ubuntu, Debian and others that use .deb, x86-64',
    steps:
      'Double-click the .deb (or run sudo apt install ./Evidra-linux-amd64.deb). On other systems use the AppImage: allow it to run in Properties, Permissions, then open it.',
    others: [{ label: 'AppImage', url: `${LATEST}/Evidra-linux-x86_64.AppImage` }],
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
