// Where the desktop app is downloaded from. The installer always has the same
// name on the `desktop-latest` release, which .github/workflows/desktop-latest.yml
// refreshes each time a desktop release is published, so this link is always the
// newest version and never needs a new build of the web app or the extension.

const RELEASES = 'https://github.com/pulse-labs-tech/evidra/releases';

/** Direct download of the newest Windows installer. */
export const DESKTOP_DOWNLOAD_URL = `${RELEASES}/download/desktop-latest/Evidra-Setup.exe`;

/** All desktop releases, with notes. */
export const DESKTOP_RELEASES_URL = RELEASES;
