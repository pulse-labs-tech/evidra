import { copyFileSync, existsSync, mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { deriveKeys, newDataKey, openSealedAudio, readAllAudio } from './at-rest';
import { createRecordingStore, type RecordingEncryption } from './recordings';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'evidra-recordings-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const audioKey = deriveKeys(newDataKey()).audio;
const encrypted: RecordingEncryption = { mode: 'encrypted', audioKey };

/** 5.3 s of a tone, sent in uneven chunks as the recorder would. */
const SAMPLES = Float32Array.from({ length: 16_000 * 5 + 4_800 }, (_, i) => Math.sin(i / 7) * 0.5);

async function record(store: ReturnType<typeof createRecordingStore>) {
  const id = await store.start();
  for (
    let at = 0, step = 1_000;
    at < SAMPLES.length;
    at += step, step = ((step * 3) % 9_000) + 500
  ) {
    expect(store.append(id, SAMPLES.subarray(at, at + step))).toBe(true);
  }
  await store.finish(id);
  return id;
}

/** The WAV ranges a player asks for while it plays and seeks. */
const RANGES = [
  [0, 43],
  [0, 1_000],
  [44, 44],
  [45, 200_001],
  [100_003, 170_644],
] as const;

describe('recordings, encrypted', () => {
  it('writes only an encrypted file that plays exactly like the plain one', async () => {
    const plainStore = createRecordingStore(join(dir, 'plain'), { mode: 'plain' });
    const plainId = await record(plainStore);
    const store = createRecordingStore(join(dir, 'sealed'), encrypted);
    const id = await record(store);

    expect(readdirSync(join(dir, 'sealed'))).toEqual([`${id}.f32.enc`]);
    const samples = await store.samplesOnDisk(id);
    expect(samples).toBe(SAMPLES.length);
    const total = store.wavBytes(samples!);
    for (const [start, end] of [...RANGES, [total - 10, total - 1]] as const) {
      expect(await store.readWav(id, samples!, start, end)).toEqual(
        await plainStore.readWav(plainId, samples!, start, end),
      );
    }
    expect(await store.peaks(id, 64)).toEqual(await plainStore.peaks(plainId, 64));
    // the WAV data is the recording as 16-bit PCM, sample for sample
    const wav = await store.readWav(id, samples!, 0, total - 1);
    const pcm = Array.from({ length: SAMPLES.length }, (_, i) => wav.readInt16LE(44 + i * 2));
    expect(pcm).toEqual(Array.from(SAMPLES, (f) => Math.round(f * 32767) || 0));
  });

  it('gives the transcription process the file and the key of that file only', async () => {
    const store = createRecordingStore(dir, encrypted);
    const id = await record(store);
    const input = await store.transcriptionInput(id);
    expect(input.path.endsWith('.f32.enc')).toBe(true);
    expect(input.fileKey?.equals(audioKey)).toBe(false);
    const bytes = await readAllAudio(openSealedAudio(input.path, { fileKey: input.fileKey! }));
    expect(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)).toEqual(SAMPLES);
  });

  it('deletes encrypted recordings', async () => {
    const store = createRecordingStore(dir, encrypted);
    const a = await record(store);
    await record(store);
    await store.discard(a);
    expect(readdirSync(dir)).toHaveLength(1);
    await store.clear();
    expect(readdirSync(dir)).toEqual([]);
  });
});

describe('recordings migration', () => {
  it('encrypts plain recordings once, verified, and they play the same', async () => {
    const plainStore = createRecordingStore(dir, { mode: 'plain' });
    const id = await record(plainStore);
    const before = await Promise.all(
      RANGES.map(([s, e]) => plainStore.readWav(id, SAMPLES.length, s, e)),
    );

    const store = createRecordingStore(dir, encrypted);
    expect(await store.migrate()).toEqual([id]);
    expect(readdirSync(dir)).toEqual([`${id}.f32.enc`]);
    for (const [i, [s, e]] of RANGES.entries()) {
      expect(await store.readWav(id, SAMPLES.length, s, e)).toEqual(before[i]);
    }
    expect(await store.migrate()).toEqual([]);
  });

  it('removes the plain copy an earlier run left next to its encrypted one', async () => {
    const id = await record(createRecordingStore(dir, { mode: 'plain' }));
    const backup = join(dir, 'backup');
    copyFileSync(join(dir, `${id}.f32`), backup);
    const store = createRecordingStore(dir, encrypted);
    await store.migrate();
    // as if removing the plain file had failed
    renameSync(backup, join(dir, `${id}.f32`));
    expect(await store.migrate()).toEqual([id]);
    expect(readdirSync(dir)).toEqual([`${id}.f32.enc`]);
  });

  it('leaves recordings alone when they cannot be encrypted', async () => {
    const plainStore = createRecordingStore(dir, { mode: 'plain' });
    const id = await record(plainStore);
    expect(await createRecordingStore(dir, { mode: 'plain' }).migrate()).toEqual([]);
    expect(await createRecordingStore(dir, { mode: 'locked' }).migrate()).toEqual([]);
    expect(existsSync(join(dir, `${id}.f32`))).toBe(true);
  });
});

describe('recordings, locked', () => {
  it('records nothing and plays nothing encrypted', async () => {
    const id = await record(createRecordingStore(dir, encrypted));
    const store = createRecordingStore(dir, { mode: 'locked' });
    await expect(store.start()).rejects.toThrow('Recording is off');
    expect(await store.samplesOnDisk(id)).toBeNull();
  });
});
