import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { type KeyWrapper, loadStorageKey } from './storage-key';

let dir: string;
let file: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'evidra-key-'));
  file = join(dir, 'storage-key.json');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const xor = (bytes: Uint8Array, mask: number) => Buffer.from(bytes.map((b) => b ^ mask));

/** Stands in for safeStorage: a reversible wrapping that is not the plain key. */
const wrapper = (options: Partial<KeyWrapper> = {}): KeyWrapper => ({
  isAsyncEncryptionAvailable: async () => true,
  encryptStringAsync: async (text) => xor(Buffer.from(`wrapped:${text}`), 0x5a),
  decryptStringAsync: async (data) => {
    const text = xor(data, 0x5a).toString();
    if (!text.startsWith('wrapped:')) throw new Error('not ours');
    return { shouldReEncrypt: false, result: text.slice('wrapped:'.length) };
  },
  ...options,
});

const load = (w: KeyWrapper, platform: NodeJS.Platform = 'win32', hasEncryptedData = false) =>
  loadStorageKey({ file, wrapper: w, platform, hasEncryptedData: () => hasEncryptedData });

describe('loadStorageKey', () => {
  it('makes a key the first time, stores it wrapped, and gives the same keys afterwards', async () => {
    const first = await load(wrapper());
    expect(first.encryption).toEqual({ state: 'encrypted', keyStore: 'dpapi' });
    expect(readdirSync(dir)).toEqual(['storage-key.json']);
    const again = await load(wrapper());
    expect(again.keys?.document.equals(first.keys!.document)).toBe(true);
    expect(again.keys?.audio.equals(first.keys!.audio)).toBe(true);
    // what is on disk is the wrapped key only
    expect(readFileSync(file, 'utf8')).not.toContain('wrapped:');
  });

  it('names the key store of each system', async () => {
    expect((await load(wrapper(), 'darwin')).encryption).toEqual({
      state: 'encrypted',
      keyStore: 'keychain',
    });
    rmSync(file);
    const linux = wrapper({ getSelectedStorageBackend: () => 'gnome_libsecret' });
    expect((await load(linux, 'linux')).encryption).toEqual({
      state: 'encrypted',
      keyStore: 'keyring',
    });
  });

  it('is unavailable without a way to protect the key, and writes nothing', async () => {
    const none = wrapper({ isAsyncEncryptionAvailable: async () => false });
    expect((await load(none)).encryption.state).toBe('unavailable');
    // Linux without a keyring: Chromium's fixed password protects nothing
    for (const backend of ['basic_text', 'unknown']) {
      const w = wrapper({ getSelectedStorageBackend: () => backend });
      expect((await load(w, 'linux')).encryption.state).toBe('unavailable');
    }
    expect(existsSync(file)).toBe(false);
  });

  it('is locked when the stored key cannot be unwrapped, and keeps it', async () => {
    await load(wrapper());
    const stored = readFileSync(file, 'utf8');
    const none = wrapper({ isAsyncEncryptionAvailable: async () => false });
    expect((await load(none)).encryption).toMatchObject({ state: 'locked', reason: 'unavailable' });
    const refuses = wrapper({
      decryptStringAsync: async () => {
        throw new Error('denied');
      },
    });
    const result = await load(refuses);
    expect(result.encryption).toMatchObject({
      state: 'locked',
      reason: 'unreadable',
      detail: 'Error: denied',
    });
    expect(result.keys).toBeNull();
    expect(readFileSync(file, 'utf8')).toBe(stored);
    writeFileSync(file, 'not json');
    expect((await load(wrapper())).encryption).toMatchObject({
      state: 'locked',
      reason: 'unreadable',
    });
  });

  it('wraps the same key again when the OS rotated its own', async () => {
    const first = await load(wrapper());
    const before = readFileSync(file, 'utf8');
    // the OS now wraps differently, and says the old wrapping should be redone
    const rotated = wrapper({
      encryptStringAsync: async (text) => xor(Buffer.from(`wrapped:${text}`), 0x33),
      decryptStringAsync: async (data) => {
        for (const mask of [0x33, 0x5a]) {
          const text = xor(data, mask).toString();
          if (text.startsWith('wrapped:')) {
            return { shouldReEncrypt: mask === 0x5a, result: text.slice('wrapped:'.length) };
          }
        }
        throw new Error('not ours');
      },
    });
    const again = await load(rotated);
    expect(again.keys?.document.equals(first.keys!.document)).toBe(true);
    expect(readFileSync(file, 'utf8')).not.toBe(before);
    expect((await load(rotated)).keys?.audio.equals(first.keys!.audio)).toBe(true);
    expect(readdirSync(dir)).toEqual(['storage-key.json']);
  });

  it('never replaces a lost key while encrypted files exist', async () => {
    expect((await load(wrapper(), 'win32', true)).encryption).toMatchObject({
      state: 'locked',
      reason: 'missing',
    });
    expect(existsSync(file)).toBe(false);
  });
});
