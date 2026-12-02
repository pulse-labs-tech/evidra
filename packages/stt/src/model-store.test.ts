import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ModelSpec } from './models';
import { createModelStore, ModelIntegrityError } from './model-store';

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
});
