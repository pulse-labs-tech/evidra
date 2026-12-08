// The data key behind encryption at rest (at-rest.ts), kept wrapped by the OS:
// Electron's safeStorage, which is DPAPI on Windows, the Keychain on macOS and
// the Secret Service (GNOME Keyring, KWallet) on Linux. On disk there is only
// the wrapped key, in <userData>/storage-key.json.
//
// Three outcomes, each shown as it is in Settings:
// - encrypted:   the key was unwrapped (or made and wrapped, the first time).
// - unavailable: the OS offers nothing to protect a key with (Linux without a keyring, where
//                Chromium falls back to a fixed password): files stay plain, and Settings says so.
// - locked:      a key exists, or encrypted files do, but the key cannot be unwrapped. Nothing
//                is overwritten and nothing new is written until it can be, or until the
//                user deletes everything (storage-reset.ts). Every way in is logged with its
//                reason, and the reason reaches Settings.

import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import type { StorageEncryption, StorageLockReason } from '../shared/api';
import { type AtRestKeys, DATA_KEY_BYTES, deriveKeys, newDataKey } from './at-rest';

/** What this file needs from Electron's `safeStorage` (passed in, so it can be tested). */
export type KeyWrapper = {
  isAsyncEncryptionAvailable(): Promise<boolean>;
  encryptStringAsync(text: string): Promise<Buffer>;
  /** `shouldReEncrypt`: the OS rotated its key; wrap the value again with the new one */
  decryptStringAsync(data: Buffer): Promise<{ shouldReEncrypt: boolean; result: string }>;
  /** Linux only in Electron */
  getSelectedStorageBackend?(): string;
};

/** Linux backends that protect nothing: Chromium's fixed password, or none found. */
const NO_KEYRING = new Set(['basic_text', 'unknown']);

export type StorageKey =
  | { encryption: Extract<StorageEncryption, { state: 'encrypted' }>; keys: AtRestKeys }
  | { encryption: Exclude<StorageEncryption, { state: 'encrypted' }>; keys: null };

/** A short technical description of a failure, without paths. */
const describe = (error: unknown) =>
  (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 200);

/** Wraps the key and stores it: written whole to a temporary file, then renamed into place. */
async function save(wrapper: KeyWrapper, file: string, key: Buffer) {
  const wrapped = (await wrapper.encryptStringAsync(key.toString('base64'))).toString('base64');
  const temporary = `${file}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify({ version: 1, wrapped }), 'utf8');
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

async function unwrap(wrapper: KeyWrapper, file: string) {
  const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('version' in parsed) ||
    parsed.version !== 1 ||
    !('wrapped' in parsed) ||
    typeof parsed.wrapped !== 'string'
  ) {
    throw new Error('Unrecognised storage key file');
  }
  const { result, shouldReEncrypt } = await wrapper.decryptStringAsync(
    Buffer.from(parsed.wrapped, 'base64'),
  );
  const key = Buffer.from(result, 'base64');
  if (key.length !== DATA_KEY_BYTES) throw new Error('The storage key has the wrong length');
  return { key, shouldReEncrypt };
}

export async function loadStorageKey({
  file,
  wrapper,
  platform,
  hasEncryptedData,
}: {
  file: string;
  wrapper: KeyWrapper;
  platform: NodeJS.Platform;
  /** whether any encrypted file exists: then a missing key is lost, never replaced */
  hasEncryptedData: () => boolean;
}): Promise<StorageKey> {
  const keyStore = platform === 'win32' ? 'dpapi' : platform === 'darwin' ? 'keychain' : 'keyring';
  const usable =
    (await wrapper.isAsyncEncryptionAvailable().catch(() => false)) &&
    !(platform === 'linux' && NO_KEYRING.has(wrapper.getSelectedStorageBackend?.() ?? 'unknown'));
  const encrypted = (key: Buffer): StorageKey => ({
    encryption: { state: 'encrypted', keyStore },
    keys: deriveKeys(key),
  });
  const locked = (reason: StorageLockReason, detail: string): StorageKey => {
    console.error(`[storage] locked (${reason}): ${detail}`);
    return { encryption: { state: 'locked', reason, detail }, keys: null };
  };

  if (existsSync(file)) {
    if (!usable) {
      return locked(
        'unavailable',
        platform === 'linux'
          ? `no usable keyring (${wrapper.getSelectedStorageBackend?.() ?? 'unknown'})`
          : 'the system key store is not available',
      );
    }
    let unwrapped: Awaited<ReturnType<typeof unwrap>>;
    try {
      unwrapped = await unwrap(wrapper, file);
    } catch (error) {
      return locked('unreadable', describe(error));
    }
    if (unwrapped.shouldReEncrypt) {
      // the same key, wrapped again with the OS's new one; the old wrapping still works if this fails
      await save(wrapper, file, unwrapped.key).catch((error: unknown) =>
        console.error('[storage] the storage key could not be wrapped again', error),
      );
    }
    return encrypted(unwrapped.key);
  }
  if (hasEncryptedData())
    return locked('missing', 'encrypted files exist but storage-key.json does not');
  if (!usable) return { encryption: { state: 'unavailable' }, keys: null };

  // first run with a keyring: make the key, store it wrapped, and read it back before use
  const key = newDataKey();
  try {
    await save(wrapper, file, key);
    if (!(await unwrap(wrapper, file)).key.equals(key)) {
      throw new Error('The stored key does not match');
    }
    return encrypted(key);
  } catch (error) {
    console.error('[storage] the storage key could not be saved', error);
    await rm(file, { force: true });
    return { encryption: { state: 'unavailable' }, keys: null };
  }
}
