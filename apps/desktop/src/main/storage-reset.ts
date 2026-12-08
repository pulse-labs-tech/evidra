// "Delete all meetings" while the storage key is locked. The key cannot be unwrapped, so what it
// encrypted can never be read again, and leaving those files makes the app locked for ever (a
// lost key is never replaced while encrypted files exist: storage-key.ts). Starting over removes
// the key file and the encrypted workspace; recordings are removed by recordings.clear().
// Only ever called for the locked state, on the user's explicit request.

import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

export async function resetLockedStorage({
  keyFile,
  workspaceDir,
}: {
  keyFile: string;
  workspaceDir: string;
}): Promise<void> {
  const names = await readdir(workspaceDir).catch(() => [] as string[]);
  const sealed = names.filter((name) => /\.json\.enc(\.tmp|\.unreadable-\d+)?$/.test(name));
  await Promise.all([
    rm(keyFile, { force: true }),
    ...sealed.map((name) => rm(join(workspaceDir, name), { force: true })),
  ]);
}
