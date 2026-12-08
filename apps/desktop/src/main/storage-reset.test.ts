import { existsSync, mkdtempSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetLockedStorage } from './storage-reset';

let dir = '';
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'evidra-reset-'));
  mkdirSync(join(dir, 'workspace'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('resetLockedStorage', () => {
  it('removes the key file and every encrypted workspace file, and nothing else', async () => {
    const keyFile = join(dir, 'storage-key.json');
    writeFileSync(keyFile, '{}');
    const workspaceDir = join(dir, 'workspace');
    for (const name of [
      'evidra.workspace.v1.json.enc',
      'evidra.profile.json.enc.tmp',
      'evidra.old.json.enc.unreadable-123',
      'notes.txt',
    ]) {
      writeFileSync(join(workspaceDir, name), 'x');
    }
    await resetLockedStorage({ keyFile, workspaceDir });
    expect(existsSync(keyFile)).toBe(false);
    expect(readdirSync(workspaceDir)).toEqual(['notes.txt']);
  });

  it('is fine when there is nothing to remove', async () => {
    await expect(
      resetLockedStorage({
        keyFile: join(dir, 'storage-key.json'),
        workspaceDir: join(dir, 'missing'),
      }),
    ).resolves.toBeUndefined();
  });
});
