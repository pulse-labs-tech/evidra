// Downloads a model once and proves it is the right one before use:
//   write to <file>.part → resume with an HTTP Range request if interrupted →
//   SHA-256 the whole file → rename to <file> only when the hash matches.
// A wrong hash deletes the partial file; nothing unverified is ever loaded.

import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ModelSpec } from './models';

export type ModelStatus =
  | { state: 'missing' }
  | { state: 'partial'; bytes: number; total: number }
  | { state: 'ready'; path: string };

export type DownloadProgress = { received: number; total: number };

export class ModelIntegrityError extends Error {
  constructor(spec: ModelSpec, actual: string) {
    super(`${spec.file}: SHA-256 ${actual} does not match pinned ${spec.sha256}`);
    this.name = 'ModelIntegrityError';
  }
}

const size = async (path: string) => {
  try {
    return (await stat(path)).size;
  } catch {
    return null;
  }
};

export async function sha256File(path: string) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}

export function createModelStore(directory: string, fetchImpl: typeof fetch = fetch) {
  const finalPath = (spec: ModelSpec) => join(directory, spec.file);
  const partPath = (spec: ModelSpec) => `${finalPath(spec)}.part`;

  async function status(spec: ModelSpec): Promise<ModelStatus> {
    if ((await size(finalPath(spec))) !== null) return { state: 'ready', path: finalPath(spec) };
    const partial = await size(partPath(spec));
    return partial === null
      ? { state: 'missing' }
      : { state: 'partial', bytes: partial, total: spec.bytes };
  }

  async function download(
    spec: ModelSpec,
    {
      onProgress,
      signal,
    }: { onProgress?: (p: DownloadProgress) => void; signal?: AbortSignal } = {},
  ): Promise<string> {
    if (!spec.sha256) throw new Error(`${spec.file} has no pinned SHA-256; refusing to download`);
    const done = finalPath(spec);
    if ((await size(done)) !== null) return done;
    await mkdir(directory, { recursive: true });

    const part = partPath(spec);
    let offset = (await size(part)) ?? 0;
    if (offset < spec.bytes) {
      const response = await fetchImpl(spec.url, {
        headers: offset ? { Range: `bytes=${offset}-` } : {},
        signal,
        redirect: 'follow',
      });
      // 206 continues the partial file; 200 means the server ignored Range: start over
      if (response.status === 200) offset = 0;
      else if (response.status !== 206) {
        throw new Error(`${spec.file}: download failed with HTTP ${response.status}`);
      }
      if (!response.body) throw new Error(`${spec.file}: empty response body`);

      let received = offset;
      const progress = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          received += chunk.length;
          onProgress?.({ received, total: spec.bytes });
          callback(null, chunk);
        },
      });
      await pipeline(
        Readable.fromWeb(response.body as import('node:stream/web').ReadableStream),
        progress,
        createWriteStream(part, { flags: offset ? 'a' : 'w' }),
        { signal },
      );
    }

    const actual = await sha256File(part);
    if (actual !== spec.sha256) {
      await rm(part, { force: true });
      throw new ModelIntegrityError(spec, actual);
    }
    await rename(part, done);
    return done;
  }

  return { status, download, path: finalPath };
}

export type ModelStore = ReturnType<typeof createModelStore>;
