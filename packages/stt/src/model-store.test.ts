import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ModelSpec } from './models';
import { ModelIntegrityError } from './download-error';
import { createModelStore } from './model-store';

const payload = Buffer.from('ggml model bytes '.repeat(1000));
const spec = (overrides: Partial<ModelSpec> = {}): ModelSpec => ({
  id: 'test',
  file: 'model.bin',
  url: 'https://models.test/model.bin',
  sha256: createHash('sha256').update(payload).digest('hex'),
  bytes: payload.length,
  ...overrides,
});

/** A fake server that honours Range like Hugging Face's CDN. */
const server = (requests: (string | null)[]): typeof fetch =>
  (async (_url: string, init?: RequestInit) => {
    const range = new Headers(init?.headers).get('Range');
    requests.push(range);
    const start = range ? Number(range.match(/bytes=(\d+)-/)![1]) : 0;
    return new Response(payload.subarray(start), { status: range ? 206 : 200 });
  }) as typeof fetch;

const tempDir = () => mkdtemp(join(tmpdir(), 'evidra-stt-'));

describe('model store', () => {
  it('downloads, verifies and publishes the model', async () => {
    const dir = await tempDir();
    const requests: (string | null)[] = [];
    const store = createModelStore(dir, server(requests));
    expect(await store.status(spec())).toEqual({ state: 'missing' });
    const path = await store.download(spec());
    expect(await readFile(path)).toEqual(payload);
    expect(await store.status(spec())).toEqual({ state: 'ready', path });
    expect(requests).toEqual([null]);
  });

  it('resumes a partial download with a Range request', async () => {
    const dir = await tempDir();
    await writeFile(join(dir, 'model.bin.part'), payload.subarray(0, 4000));
    const requests: (string | null)[] = [];
    const store = createModelStore(dir, server(requests));
    expect(await store.status(spec())).toMatchObject({ state: 'partial', bytes: 4000 });
    await store.download(spec());
    expect(requests).toEqual(['bytes=4000-']);
    expect(await readFile(join(dir, 'model.bin'))).toEqual(payload);
  });

  it('rejects bytes that do not match the pinned hash and keeps nothing', async () => {
    const dir = await tempDir();
    const store = createModelStore(dir, server([]));
    await expect(store.download(spec({ sha256: '0'.repeat(64) }))).rejects.toBeInstanceOf(
      ModelIntegrityError,
    );
    expect(await store.status(spec())).toEqual({ state: 'missing' });
  });

  it('refuses a model without a pinned hash', async () => {
    const store = createModelStore(await tempDir(), server([]));
    await expect(store.download(spec({ sha256: '' }))).rejects.toThrow(/no pinned SHA-256/);
  });

  describe('on an unreliable network', () => {
    const noWait = { retryDelayMs: 0 };

    it('resumes with a Range request after the connection drops mid-file', async () => {
      const dir = await tempDir();
      const requests: (string | null)[] = [];
      const healthy = server(requests);
      const store = createModelStore(dir, (async (url: string, init?: RequestInit) => {
        if (requests.length > 0) return healthy(url, init);
        requests.push(null);
        let sent = false;
        // the first chunk is read before the connection resets
        const body = new ReadableStream({
          async pull(controller) {
            if (!sent) {
              sent = true;
              controller.enqueue(payload.subarray(0, 4000));
            } else {
              await new Promise((r) => setTimeout(r, 50)); // let the chunk reach the disk
              controller.error(new TypeError('terminated', { cause: { code: 'ECONNRESET' } }));
            }
          },
        });
        return new Response(body, { status: 200 });
      }) as typeof fetch);
      await store.download(spec(), noWait);
      expect(requests).toEqual([null, 'bytes=4000-']);
      expect(await readFile(join(dir, 'model.bin'))).toEqual(payload);
    });

    it('retries what node reports as "fetch failed" with a network cause', async () => {
      let calls = 0;
      const ok = server([]);
      const store = createModelStore(await tempDir(), (async (url: string, init?: RequestInit) => {
        if (++calls < 3) {
          throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
        }
        return ok(url, init);
      }) as typeof fetch);
      await store.download(spec(), noWait);
      expect(calls).toBe(3);
    });

    it('gives up after the attempts it was given', async () => {
      let calls = 0;
      const store = createModelStore(await tempDir(), (async () => {
        calls++;
        throw new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } });
      }) as typeof fetch);
      await expect(store.download(spec(), { attempts: 2, ...noWait })).rejects.toThrow(
        'fetch failed',
      );
      expect(calls).toBe(2);
    });

    it('does not retry what waiting cannot fix (an untrusted certificate)', async () => {
      let calls = 0;
      const store = createModelStore(await tempDir(), (async () => {
        calls++;
        throw new TypeError('fetch failed', {
          cause: { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', message: 'unable to verify' },
        });
      }) as typeof fetch);
      await expect(store.download(spec(), noWait)).rejects.toThrow('fetch failed');
      expect(calls).toBe(1);
    });

    it('does not retry a 404, retries a 503', async () => {
      const statuses = [503, 404];
      let calls = 0;
      const store = createModelStore(await tempDir(), (async () => {
        calls++;
        return new Response(null, { status: statuses.shift() ?? 200 });
      }) as typeof fetch);
      await expect(store.download(spec(), noWait)).rejects.toMatchObject({ status: 404 });
      expect(calls).toBe(2);
    });

    it('abandons a connection that goes silent', async () => {
      const store = createModelStore(
        await tempDir(),
        ((_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
          })) as typeof fetch,
      );
      await expect(store.download(spec(), { attempts: 1, stallMs: 20 })).rejects.toThrow(/stalled/);
    });

    it('stops at once when the caller aborts', async () => {
      let calls = 0;
      const controller = new AbortController();
      const store = createModelStore(await tempDir(), (async () => {
        calls++;
        controller.abort();
        throw new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } });
      }) as typeof fetch);
      await expect(
        store.download(spec(), { signal: controller.signal, ...noWait }),
      ).rejects.toThrow('fetch failed');
      expect(calls).toBe(1);
    });
  });
});
