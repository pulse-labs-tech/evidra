// The workspace document (meetings, transcripts, notes…) on disk, one file per
// key in <userData>/workspace/. localStorage held it before, but Chromium caps
// it at a few megabytes — a few dozen hours of transcript — and a write past
// that is lost. Reads are synchronous (once, at startup); writes are coalesced
// (the last value wins), written to a temporary file, flushed and renamed over
// the old one, so a crash never leaves half a document.
//
// Encrypted (the usual case, see storage-key.ts) a key is kept in `<key>.json.enc`
// (at-rest.ts); plain, in `<key>.json`. `migrate` encrypts plain files left by
// earlier versions once: the encrypted copy is written, read back and compared
// before the plain file is removed. Locked (encrypted files whose key cannot be
// unwrapped) nothing is read from or written over them.

import { existsSync, readFileSync, renameSync } from 'node:fs';
import { mkdir, open, readdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { openDocument, sealDocument } from './at-rest';

/** Keys the renderer may use: `evidra.` and a short name. */
export const STORAGE_KEY_PATTERN = /^evidra\.[\w.-]{1,64}$/;
/** Pause after the last change before writing, so typing writes once. */
const WRITE_DELAY_MS = 300;

export type WorkspaceEncryption =
  | { mode: 'plain' }
  | { mode: 'encrypted'; key: Buffer }
  | { mode: 'locked' };

/** Writes a file in full and flushes it to the disk before returning. */
export async function writeDurably(path: string, data: string | Buffer) {
  const file = await open(path, 'w');
  try {
    await file.writeFile(data);
    await file.sync();
  } finally {
    await file.close();
  }
}

export function createWorkspaceFile(
  directory: string,
  encryption: WorkspaceEncryption,
  onError: (error: unknown) => void,
) {
  const plainPath = (key: string) => join(directory, `${key}.json`);
  const sealedPath = (key: string) => join(directory, `${key}.json.enc`);
  const pending = new Map<string, string>();
  let timer: NodeJS.Timeout | undefined;
  let writing: Promise<void> = Promise.resolve();
  let inFlight = 0;

  /** An encrypted file this key cannot open is kept aside, never written over. */
  const setAside = (path: string) => {
    const aside = `${path}.unreadable-${Date.now()}`;
    renameSync(path, aside);
    onError(new Error(`${path} could not be decrypted; it was kept as ${aside}`));
  };

  const store = async (key: string, value: string) => {
    if (encryption.mode === 'encrypted') {
      const temporary = `${sealedPath(key)}.tmp`;
      await writeDurably(temporary, sealDocument(encryption.key, key, value));
      await rename(temporary, sealedPath(key));
      // a plain copy left by an earlier version (or a migration that could not finish) goes
      await rm(plainPath(key), { force: true });
    } else {
      const temporary = `${plainPath(key)}.tmp`;
      await writeDurably(temporary, value);
      await rename(temporary, plainPath(key));
    }
  };

  const flush = () => {
    clearTimeout(timer);
    const batch = [...pending];
    pending.clear();
    if (batch.length) {
      inFlight++;
      writing = writing
        .then(async () => {
          await mkdir(directory, { recursive: true });
          for (const [key, value] of batch) await store(key, value);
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
      if (encryption.mode !== 'plain' && existsSync(sealedPath(key))) {
        if (encryption.mode === 'locked') return null;
        try {
          return openDocument(encryption.key, key, readFileSync(sealedPath(key)));
        } catch (error) {
          onError(error);
          setAside(sealedPath(key));
        }
      }
      try {
        return readFileSync(plainPath(key), 'utf8');
      } catch {
        return null;
      }
    },
    write(key: string, value: string) {
      if (encryption.mode === 'locked') {
        onError(new Error('Not saved: the storage key is locked'));
        return;
      }
      pending.set(key, value);
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), WRITE_DELAY_MS);
    },
    /** Writes what is waiting now; resolves once everything is on disk. */
    flush,
    /** Nothing waiting or being written. */
    idle: () => pending.size === 0 && inFlight === 0,

    /**
     * Encrypts the plain files an earlier version left, once each: the encrypted copy is
     * written, read back and compared, and only then is the plain file removed. Run before
     * the window opens. Returns the keys it encrypted.
     */
    async migrate() {
      if (encryption.mode !== 'encrypted') return [];
      const names = await readdir(directory).catch(() => [] as string[]);
      const done: string[] = [];
      for (const name of names) {
        const key = name.endsWith('.json') ? name.slice(0, -'.json'.length) : '';
        if (!STORAGE_KEY_PATTERN.test(key)) continue;
        try {
          if (existsSync(sealedPath(key))) {
            try {
              // already encrypted (an earlier run stopped before removing the plain file)
              openDocument(encryption.key, key, await readFile(sealedPath(key)));
              await rm(plainPath(key), { force: true });
              continue;
            } catch {
              setAside(sealedPath(key));
            }
          }
          const plain = await readFile(plainPath(key), 'utf8');
          const temporary = `${sealedPath(key)}.tmp`;
          await writeDurably(temporary, sealDocument(encryption.key, key, plain));
          if (openDocument(encryption.key, key, await readFile(temporary)) !== plain) {
            throw new Error(`The encrypted copy of ${key} does not match`);
          }
          await rename(temporary, sealedPath(key));
          await rm(plainPath(key), { force: true });
          done.push(key);
        } catch (error) {
          // the plain file stays, and is used, until a later run or the next write
          onError(error);
        }
      }
      return done;
    },
  };
}

export type WorkspaceFile = ReturnType<typeof createWorkspaceFile>;
