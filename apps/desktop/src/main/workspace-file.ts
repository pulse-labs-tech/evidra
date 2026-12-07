// The workspace document (meetings, transcripts, notes…) on disk, one JSON file
// per key in <userData>/workspace/. localStorage held it before, but Chromium
// caps it at a few megabytes — a few dozen hours of transcript — and a write
// past that is lost. Reads are synchronous (once, at startup); writes are
// coalesced (the last value wins), written to a temporary file and renamed over
// the old one, so a crash never leaves half a document.

import { readFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Keys the renderer may use: `evidra.` and a short name. */
export const STORAGE_KEY_PATTERN = /^evidra\.[\w.-]{1,64}$/;
/** Pause after the last change before writing, so typing writes once. */
const WRITE_DELAY_MS = 300;

export function createWorkspaceFile(directory: string, onError: (error: unknown) => void) {
  const path = (key: string) => join(directory, `${key}.json`);
  const pending = new Map<string, string>();
  let timer: NodeJS.Timeout | undefined;
  let writing: Promise<void> = Promise.resolve();
  let inFlight = 0;

  const flush = () => {
    clearTimeout(timer);
    const batch = [...pending];
    pending.clear();
    if (batch.length) {
      inFlight++;
      writing = writing
        .then(async () => {
          await mkdir(directory, { recursive: true });
          for (const [key, value] of batch) {
            const temporary = `${path(key)}.tmp`;
            await writeFile(temporary, value, 'utf8');
            await rename(temporary, path(key));
          }
        })
        .catch(onError)
        .finally(() => {
          inFlight--;
        });
    }
    return writing;
  };

  return {
    /** The stored value; one not yet written counts as stored. */
    read(key: string): string | null {
      const waiting = pending.get(key);
      if (waiting !== undefined) return waiting;
      try {
        return readFileSync(path(key), 'utf8');
      } catch {
        return null;
      }
    },
    write(key: string, value: string) {
      pending.set(key, value);
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), WRITE_DELAY_MS);
    },
    /** Writes what is waiting now; resolves once everything is on disk. */
    flush,
    /** Nothing waiting or being written. */
    idle: () => pending.size === 0 && inFlight === 0,
  };
}

export type WorkspaceFile = ReturnType<typeof createWorkspaceFile>;
