// Recordings on disk: raw 16 kHz mono float32 appended chunk by chunk while the
// meeting runs, so a long meeting never sits in one IPC message or in renderer
// memory, and the transcription process reads the file itself. For playback the
// same file is served as a 16-bit PCM WAV, converted per requested byte range,
// so seeking never reads the whole recording.
//
// Encrypted (the usual case, see storage-key.ts) a recording is `<id>.f32.enc`,
// sealed in chunks as it is written (at-rest.ts), and every read decrypts only
// the chunks it needs, in memory: no plain copy is ever written. Plain, it is
// `<id>.f32`. `migrate` encrypts the plain recordings of earlier versions, one at
// a time in the background: the encrypted copy is written, decrypted and
// compared byte for byte, and only then is the plain file removed.

import { randomUUID } from 'node:crypto';
import { createWriteStream, existsSync, type WriteStream } from 'node:fs';
import { mkdir, open as openFile, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { finished } from 'node:stream/promises';
import { CAPTURE_SAMPLE_RATE } from '../shared/api';
import {
  type AudioSource,
  audioFileKey,
  createAudioSealer,
  openPlainAudio,
  openSealedAudio,
  readAudioSalt,
  withAudio,
} from './at-rest';

/** Four hours of audio (~920 MB); a runaway recording stops growing there. */
const MAX_SAMPLES = CAPTURE_SAMPLE_RATE * 60 * 60 * 4;
const WAV_HEADER_BYTES = 44;
/** Peaks below this RMS stay low instead of being scaled up to full height. */
const QUIET_RMS = 0.02;
/** Bytes read at a time when a whole recording is scanned. */
const SCAN_BYTES = 1 << 20;

export type RecordingEncryption =
  | { mode: 'plain' }
  | { mode: 'encrypted'; audioKey: Buffer }
  | { mode: 'locked' };

/** A recording being written; `error` is set when the disk refused a write (e.g. full). */
type Open = {
  stream: WriteStream;
  samples: number;
  sealer: ReturnType<typeof createAudioSealer> | null;
  error?: Error;
};

/**
 * Bytes as float32 samples (little-endian, as every platform Electron ships on), without a
 * copy unless the bytes are not 4-byte aligned.
 */
function asFloats(bytes: Buffer) {
  const length = bytes.length >> 2;
  return bytes.byteOffset % 4 === 0
    ? new Float32Array(bytes.buffer, bytes.byteOffset, length)
    : new Float32Array(new Uint8Array(bytes.subarray(0, length * 4)).buffer);
}

/** Canonical 44-byte header: PCM, mono, 16-bit, 16 kHz. */
function wavHeader(samples: number) {
  const data = samples * 2;
  const header = Buffer.alloc(WAV_HEADER_BYTES);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + data, 4);
  header.write('WAVEfmt ', 8, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(CAPTURE_SAMPLE_RATE, 24);
  header.writeUInt32LE(CAPTURE_SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(data, 40);
  return header;
}

export function createRecordingStore(directory: string, encryption: RecordingEncryption) {
  const open = new Map<string, Open>();
  const lengths = new Map<string, number>();
  const peaks = new Map<string, number[]>();
  /** plaintext bytes of finished recordings (an encrypted one is opened to learn it) */
  const sizes = new Map<string, number>();
  /** the recording `migrate` is encrypting; deleting it waits for that to finish */
  let migrating: { id: string; done: Promise<unknown> } | null = null;
  const plainPath = (id: string) => join(directory, `${id}.f32`);
  const sealedPath = (id: string) => join(directory, `${id}.f32.enc`);

  /** The recording's audio, decrypted as it is read. */
  const source = (id: string): Promise<AudioSource> => {
    const sealed = () =>
      encryption.mode === 'encrypted'
        ? openSealedAudio(sealedPath(id), { audioKey: encryption.audioKey })
        : Promise.reject(new Error('The storage key is locked'));
    if (encryption.mode !== 'plain' && existsSync(sealedPath(id))) return sealed();
    // `migrate` may have just swapped the plain file for its encrypted copy
    return openPlainAudio(plainPath(id)).catch((error: unknown) => {
      if (encryption.mode !== 'plain' && existsSync(sealedPath(id))) return sealed();
      throw error;
    });
  };

  /** Samples in a finished recording on disk; null while it is open or when it is gone. */
  const samplesOnDisk = async (id: string) => {
    if (open.has(id)) return null;
    let bytes = sizes.get(id);
    if (bytes === undefined) {
      try {
        bytes = await withAudio(source(id), async (audio) => audio.bytes);
      } catch {
        return null;
      }
      sizes.set(id, bytes);
    }
    return Math.floor(bytes / 4);
  };

  const remove = async (id: string) => {
    if (migrating?.id === id) await migrating.done;
    const recording = open.get(id);
    open.delete(id);
    lengths.delete(id);
    sizes.delete(id);
    for (const key of peaks.keys()) if (key.startsWith(id)) peaks.delete(key);
    recording?.stream.destroy();
    await Promise.all(
      [plainPath(id), sealedPath(id), `${sealedPath(id)}.tmp`].map((path) =>
        rm(path, { force: true }),
      ),
    );
  };

  /** Encrypts one plain recording: sealed copy → decrypted and compared → plain removed. */
  const encryptOne = async (id: string, audioKey: Buffer) => {
    const plain = plainPath(id);
    const sealed = sealedPath(id);
    if (existsSync(sealed)) {
      // an earlier run encrypted it but could not remove the plain file
      const readable = await withAudio(
        openSealedAudio(sealed, { audioKey }),
        async () => true,
      ).catch(() => false);
      if (readable) return rm(plain, { force: true });
      await rm(sealed, { force: true });
    }
    const temporary = `${sealed}.tmp`;
    const sealer = createAudioSealer(audioKey);
    const out = await openFile(temporary, 'w');
    try {
      await withAudio(openPlainAudio(plain), async (audio) => {
        for (let position = 0; position < audio.bytes; position += SCAN_BYTES) {
          await out.write(sealer.push(await audio.read(position, SCAN_BYTES)));
        }
      });
      await out.write(sealer.end());
      await out.sync();
    } finally {
      await out.close();
    }
    await withAudio(openPlainAudio(plain), (original) =>
      withAudio(openSealedAudio(temporary, { audioKey }), async (copy) => {
        if (copy.bytes !== original.bytes) throw new Error(`The encrypted copy of ${id} differs`);
        for (let position = 0; position < original.bytes; position += SCAN_BYTES) {
          const [a, b] = await Promise.all([
            original.read(position, SCAN_BYTES),
            copy.read(position, SCAN_BYTES),
          ]);
          if (!a.equals(b)) throw new Error(`The encrypted copy of ${id} differs`);
        }
      }),
    );
    await rename(temporary, sealed);
    await rm(plain, { force: true });
  };

  return {
    samplesOnDisk,
    wavBytes: (samples: number) => WAV_HEADER_BYTES + samples * 2,

    /** What the transcription process reads: the file, and its key when it is encrypted. */
    async transcriptionInput(id: string): Promise<{ path: string; fileKey?: Buffer }> {
      if (encryption.mode === 'encrypted' && existsSync(sealedPath(id))) {
        const salt = await readAudioSalt(sealedPath(id));
        return { path: sealedPath(id), fileKey: audioFileKey(encryption.audioKey, salt) };
      }
      return { path: plainPath(id) };
    },

    /** Bytes `start`–`end` (inclusive) of the recording as a WAV file. */
    async readWav(id: string, samples: number, start: number, end: number) {
      const out = Buffer.alloc(end - start + 1);
      let written = 0;
      if (start < WAV_HEADER_BYTES) {
        written = wavHeader(samples).copy(out, 0, start, Math.min(WAV_HEADER_BYTES, end + 1));
      }
      if (end >= WAV_HEADER_BYTES) {
        // byte offsets into the PCM data, then the samples that cover them
        const from = Math.max(start, WAV_HEADER_BYTES) - WAV_HEADER_BYTES;
        const to = end - WAV_HEADER_BYTES;
        const first = from >> 1;
        const count = (to >> 1) - first + 1;
        const floats = asFloats(
          await withAudio(source(id), (audio) => audio.read(first * 4, count * 4)),
        );
        // typed views, not readFloatLE / writeInt16LE per sample: ~10× faster per range
        const pcm = Buffer.alloc(count * 2);
        const int16 = new Int16Array(pcm.buffer, pcm.byteOffset, count);
        for (let i = 0; i < floats.length; i++) {
          const value = Math.round(floats[i]! * 32767) || 0;
          int16[i] = value > 32767 ? 32767 : value < -32768 ? -32768 : value;
        }
        pcm.copy(out, written, from - first * 2, from - first * 2 + (to - from + 1));
      }
      return out;
    },

    /** RMS loudness of `bars` equal slices, scaled so the loudest is 1. */
    async peaks(id: string, bars: number) {
      const key = `${id}:${bars}`;
      const cached = peaks.get(key);
      if (cached) return cached;
      const samples = await samplesOnDisk(id);
      if (samples === null) return null;
      const perBar = Math.max(1, Math.ceil(samples / bars));
      const rms: number[] = [];
      let sum = 0;
      let count = 0;
      await withAudio(source(id), async (audio) => {
        for (let position = 0; position < samples * 4; position += SCAN_BYTES) {
          const chunk = asFloats(await audio.read(position, SCAN_BYTES));
          if (!chunk.length) break;
          for (let i = 0; i < chunk.length; i++) {
            const value = chunk[i]!;
            sum += value * value;
            if (++count === perBar) {
              rms.push(Math.sqrt(sum / count));
              sum = 0;
              count = 0;
            }
          }
        }
      });
      if (count) rms.push(Math.sqrt(sum / count));
      while (rms.length < bars) rms.push(0);
      const loudest = Math.max(QUIET_RMS, ...rms);
      const result = rms.map((v) => Math.round((v / loudest) * 100) / 100);
      peaks.set(key, result);
      return result;
    },

    /** Deletes every finished recording (open ones keep recording). */
    async clear() {
      const files = await readdir(directory).catch(() => [] as string[]);
      const ids = new Set(
        files
          .map((name) => /^(.+?)\.f32(\.enc(\.tmp)?)?$/.exec(name)?.[1])
          .filter((id) => id !== undefined),
      );
      await Promise.all([...ids].filter((id) => !open.has(id)).map(remove));
    },

    async start() {
      if (encryption.mode === 'locked') {
        throw new Error(
          'Recording is off: Evidra could not unlock its storage key in the system keychain. Unlock it and restart Evidra.',
        );
      }
      await mkdir(directory, { recursive: true });
      const id = randomUUID();
      const encrypted = encryption.mode === 'encrypted';
      const recording: Open = {
        stream: createWriteStream(encrypted ? sealedPath(id) : plainPath(id)),
        samples: 0,
        sealer: encrypted ? createAudioSealer(encryption.audioKey) : null,
      };
      // without a listener a write error would be an uncaught exception in main;
      // the recording stops growing and finish() reports it
      recording.stream.on('error', (error) => {
        recording.error ??= error;
      });
      open.set(id, recording);
      return id;
    },

    /** false when the recording is not open (finished, discarded, or full) */
    append(id: string, samples: Float32Array) {
      const recording = open.get(id);
      if (!recording || recording.error || recording.samples + samples.length > MAX_SAMPLES) {
        return false;
      }
      const bytes = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
      const sealed = recording.sealer ? recording.sealer.push(bytes) : bytes;
      if (sealed.length) recording.stream.write(sealed);
      recording.samples += samples.length;
      return true;
    },

    async finish(id: string) {
      const recording = open.get(id);
      if (recording) {
        open.delete(id);
        if (recording.sealer) recording.stream.end(recording.sealer.end());
        else recording.stream.end();
        await finished(recording.stream).catch(() => {});
        if (recording.error) {
          throw new Error(
            `The recording could not be saved on this computer (${recording.error.message}). Free some disk space and record again.`,
          );
        }
        lengths.set(id, recording.samples);
      }
      const samples = lengths.get(id);
      if (samples === undefined) throw new Error('Unknown recording');
      return { seconds: samples / CAPTURE_SAMPLE_RATE };
    },

    has: (id: string) => lengths.has(id),

    discard: remove,

    /**
     * Encrypts the plain recordings an earlier version left, one at a time. A recording that
     * fails stays plain (and playable) and is tried again on the next launch. Returns the ids
     * it encrypted.
     */
    async migrate(onError: (id: string, error: unknown) => void = () => {}) {
      if (encryption.mode !== 'encrypted') return [];
      const files = await readdir(directory).catch(() => [] as string[]);
      const done: string[] = [];
      for (const name of files) {
        if (!name.endsWith('.f32')) continue;
        const id = name.slice(0, -'.f32'.length);
        if (open.has(id) || !existsSync(plainPath(id))) continue;
        const job = encryptOne(id, encryption.audioKey);
        migrating = { id, done: job.catch(() => {}) };
        try {
          await job;
          done.push(id);
        } catch (error) {
          await rm(`${sealedPath(id)}.tmp`, { force: true }).catch(() => {});
          onError(id, error);
        } finally {
          migrating = null;
        }
      }
      return done;
    },
  };
}

export type RecordingStore = ReturnType<typeof createRecordingStore>;
