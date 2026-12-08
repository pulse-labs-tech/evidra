import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deriveKeys, newDataKey, sealDocument } from './at-rest';
import { createWorkspaceFile, type WorkspaceEncryption } from './workspace-file';

const KEY = 'evidra.workspace.v1';
const DOC = JSON.stringify({ meetings: [{ title: 'Họp sản phẩm' }] });

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'evidra-workspace-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const documentKey = deriveKeys(newDataKey()).document;
const encrypted: WorkspaceEncryption = { mode: 'encrypted', key: documentKey };
const plainFile = () => join(dir, `${KEY}.json`);
const sealedFile = () => join(dir, `${KEY}.json.enc`);

describe('workspace file, encrypted', () => {
  it('writes only an encrypted file, and reads it back', async () => {
    const workspace = createWorkspaceFile(dir, encrypted, vi.fn<(error: unknown) => void>());
    workspace.write(KEY, DOC);
    await workspace.flush();
    expect(readdirSync(dir)).toEqual([`${KEY}.json.enc`]);
    expect(readFileSync(sealedFile()).includes(Buffer.from('Họp sản phẩm'))).toBe(false);
    expect(createWorkspaceFile(dir, encrypted, vi.fn<(error: unknown) => void>()).read(KEY)).toBe(
      DOC,
    );
  });

  it('encrypts a plain file once, verified, and removes the plain copy', async () => {
    writeFileSync(plainFile(), DOC);
    const workspace = createWorkspaceFile(dir, encrypted, vi.fn<(error: unknown) => void>());
    expect(await workspace.migrate()).toEqual([KEY]);
    expect(readdirSync(dir)).toEqual([`${KEY}.json.enc`]);
    expect(workspace.read(KEY)).toBe(DOC);
    expect(await workspace.migrate()).toEqual([]);
  });

  it('keeps the encrypted copy when an earlier run left both', async () => {
    writeFileSync(sealedFile(), sealDocument(documentKey, KEY, 'newer'));
    writeFileSync(plainFile(), 'older');
    const workspace = createWorkspaceFile(dir, encrypted, vi.fn<(error: unknown) => void>());
    expect(workspace.read(KEY)).toBe('newer');
    await workspace.migrate();
    expect(existsSync(plainFile())).toBe(false);
    expect(workspace.read(KEY)).toBe('newer');
  });

  it('sets an unreadable encrypted file aside instead of writing over it', async () => {
    writeFileSync(sealedFile(), sealDocument(deriveKeys(newDataKey()).document, KEY, 'other'));
    writeFileSync(plainFile(), DOC);
    const onError = vi.fn<(error: unknown) => void>();
    const workspace = createWorkspaceFile(dir, encrypted, onError);
    await workspace.migrate();
    expect(workspace.read(KEY)).toBe(DOC);
    expect(readdirSync(dir).some((name) => name.includes('.unreadable-'))).toBe(true);
    expect(onError).toHaveBeenCalled();
  });

  it('removes a stale plain copy when it writes', async () => {
    writeFileSync(plainFile(), 'stale');
    const workspace = createWorkspaceFile(dir, encrypted, vi.fn<(error: unknown) => void>());
    workspace.write(KEY, DOC);
    await workspace.flush();
    expect(existsSync(plainFile())).toBe(false);
  });

  it('ignores files that are not workspace keys', async () => {
    writeFileSync(join(dir, 'notes.json'), '{}');
    expect(
      await createWorkspaceFile(dir, encrypted, vi.fn<(error: unknown) => void>()).migrate(),
    ).toEqual([]);
    expect(existsSync(join(dir, 'notes.json'))).toBe(true);
  });
});

describe('workspace file, plain or locked', () => {
  it('plain: writes the JSON as it is and never migrates', async () => {
    writeFileSync(plainFile(), 'before');
    const workspace = createWorkspaceFile(
      dir,
      { mode: 'plain' },
      vi.fn<(error: unknown) => void>(),
    );
    expect(await workspace.migrate()).toEqual([]);
    workspace.write(KEY, DOC);
    await workspace.flush();
    expect(readFileSync(plainFile(), 'utf8')).toBe(DOC);
  });

  it('locked: reads nothing from encrypted files and writes nothing', async () => {
    writeFileSync(sealedFile(), sealDocument(documentKey, KEY, DOC));
    const before = readFileSync(sealedFile());
    const onError = vi.fn<(error: unknown) => void>();
    const workspace = createWorkspaceFile(dir, { mode: 'locked' }, onError);
    expect(workspace.read(KEY)).toBeNull();
    workspace.write(KEY, 'new');
    await workspace.flush();
    expect(onError).toHaveBeenCalled();
    expect(readdirSync(dir)).toEqual([`${KEY}.json.enc`]);
    expect(readFileSync(sealedFile()).equals(before)).toBe(true);
  });
});
