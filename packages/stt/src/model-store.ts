// Downloads a model once and proves it is the right one before use:
//   write to <file>.part → resume with an HTTP Range request if interrupted →
//   SHA-256 the whole file → rename to <file> only when the hash matches.
// A wrong hash deletes the partial file; nothing unverified is ever loaded.
// A dropped or stalled connection is retried by resuming the .part file; a failure that
// waiting will not fix (certificate, disk, hash) is reported at once.

import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  DownloadHttpError,
  DownloadStalledError,
  isTransientDownloadError,
  ModelIntegrityError,
} from './download-error';
import type { ModelSpec } from './models';

export type ModelStatus =
  | { state: 'missing' }
  | { state: 'partial'; bytes: number; total: number }
  | { state: 'ready'; path: string };

export type DownloadProgress = { received: number; total: number };

export type DownloadOptions = {
  onProgress?: (p: DownloadProgress) => void;
  signal?: AbortSignal;
  /** tries in all, the first included (default 4) */
  attempts?: number;
  /** wait before the second try; doubles each time (default 1 s) */
  retryDelayMs?: number;
  /** give up on a connection that sends nothing for this long (default 30 s) */
  stallMs?: number;
};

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

  /** One request that appends to the .part file from where it stopped. */
  async function fetchPart(
    spec: ModelSpec,
    { onProgress, signal, stallMs = 30_000 }: DownloadOptions,
  ) {
    const part = partPath(spec);
    let offset = (await size(part)) ?? 0;
    if (offset > spec.bytes) {
      await rm(part, { force: true });
      offset = 0;
    }
    if (offset === spec.bytes) return;

    // a connection that is open but silent never errors by itself
    const stalled = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => stalled.abort(new DownloadStalledError(spec.file, stallMs)),
        stallMs,
      );
    };
    const abort = signal ? AbortSignal.any([signal, stalled.signal]) : stalled.signal;

    watch();
    try {
      const response = await fetchImpl(spec.url, {
        headers: offset ? { Range: `bytes=${offset}-` } : {},
        signal: abort,
        redirect: 'follow',
      });
      // 206 continues the partial file; 200 means the server ignored Range: start over
      if (response.status === 200) offset = 0;
      else if (response.status !== 206) {
        if (response.status === 416) await rm(part, { force: true });
        throw new DownloadHttpError(response.status, spec.file);
      }
      if (!response.body) throw new Error(`${spec.file}: empty response body`);

      let received = offset;
      const progress = new Transform({
        transform(chunk: Buffer, _encoding, callback) {
          watch();
          received += chunk.length;
          onProgress?.({ received, total: spec.bytes });
          callback(null, chunk);
        },
      });
      await pipeline(
        Readable.fromWeb(response.body as import('node:stream/web').ReadableStream),
        progress,
        createWriteStream(part, { flags: offset ? 'a' : 'w' }),
        { signal: abort },
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async function download(spec: ModelSpec, options: DownloadOptions = {}): Promise<string> {
    if (!spec.sha256) throw new Error(`${spec.file} has no pinned SHA-256; refusing to download`);
    const { signal, attempts = 4, retryDelayMs = 1000 } = options;
    const done = finalPath(spec);
    if ((await size(done)) !== null) return done;
    await mkdir(directory, { recursive: true });

    for (let attempt = 1; ; attempt++) {
      try {
        await fetchPart(spec, options);
        break;
      } catch (error) {
        if (signal?.aborted || attempt >= attempts || !isTransientDownloadError(error)) throw error;
        await sleep(retryDelayMs * 2 ** (attempt - 1), undefined, { signal });
      }
    }

    const part = partPath(spec);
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
