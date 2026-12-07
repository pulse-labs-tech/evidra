// Recordings on disk: raw 16 kHz mono float32 (`<id>.f32`) appended chunk by
// chunk while the meeting runs, so a long meeting never sits in one IPC message
// or in renderer memory, and the transcription worker reads the file itself.
// For playback the same file is served as a 16-bit PCM WAV, converted per
// requested byte range, so seeking never reads the whole recording.

import { randomUUID } from 'node:crypto';
import { createWriteStream, type WriteStream } from 'node:fs';
import { mkdir, open as openFile, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { finished } from 'node:stream/promises';
import { CAPTURE_SAMPLE_RATE } from '../shared/api';

/** Four hours of audio (~920 MB); a runaway recording stops growing there. */
const MAX_SAMPLES = CAPTURE_SAMPLE_RATE * 60 * 60 * 4;
const WAV_HEADER_BYTES = 44;
/** Peaks below this RMS stay low instead of being scaled up to full height. */
const QUIET_RMS = 0.02;

/** A recording being written; `error` is set when the disk refused a write (e.g. full). */
type Open = { stream: WriteStream; samples: number; error?: Error };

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

export function createRecordingStore(directory: string) {
  const open = new Map<string, Open>();
  const lengths = new Map<string, number>();
  const peaks = new Map<string, number[]>();
  const path = (id: string) => join(directory, `${id}.f32`);

  /** Samples in a finished recording on disk; null while it is open or when it is gone. */
  const samplesOnDisk = async (id: string) => {
    if (open.has(id)) return null;
    try {
      return Math.floor((await stat(path(id))).size / 4);
    } catch {
      return null;
    }
  };

  const remove = async (id: string) => {
    const recording = open.get(id);
    open.delete(id);
    lengths.delete(id);
    for (const key of peaks.keys()) if (key.startsWith(id)) peaks.delete(key);
    recording?.stream.destroy();
    await rm(path(id), { force: true });
  };

  return {
    path,
    samplesOnDisk,
    wavBytes: (samples: number) => WAV_HEADER_BYTES + samples * 2,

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
        const floats = Buffer.alloc(((to >> 1) - first + 1) * 4);
        const file = await openFile(path(id), 'r');
        try {
          await file.read(floats, 0, floats.length, first * 4);
        } finally {
          await file.close();
        }
        const pcm = Buffer.alloc(floats.length / 2);
        for (let i = 0; i < pcm.length / 2; i++) {
          const value = Math.round(floats.readFloatLE(i * 4) * 32767);
          pcm.writeInt16LE(Math.max(-32768, Math.min(32767, value || 0)), i * 2);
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
      const chunk = Buffer.alloc(1 << 20);
      const file = await openFile(path(id), 'r');
      try {
        for (let position = 0; position < samples * 4;) {
          const { bytesRead } = await file.read(chunk, 0, chunk.length, position);
          if (!bytesRead) break;
          position += bytesRead;
          for (let i = 0; i + 4 <= bytesRead; i += 4) {
            const value = chunk.readFloatLE(i);
            sum += value * value;
            if (++count === perBar) {
              rms.push(Math.sqrt(sum / count));
              sum = 0;
              count = 0;
            }
          }
        }
      } finally {
        await file.close();
      }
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
      await Promise.all(
        files
          .filter((name) => name.endsWith('.f32') && !open.has(name.slice(0, -4)))
          .map((name) => remove(name.slice(0, -4))),
      );
    },

    async start() {
      await mkdir(directory, { recursive: true });
      const id = randomUUID();
      const recording: Open = { stream: createWriteStream(path(id)), samples: 0 };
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
      recording.stream.write(Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
      recording.samples += samples.length;
      return true;
    },

    async finish(id: string) {
      const recording = open.get(id);
      if (recording) {
        open.delete(id);
        recording.stream.end();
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
  };
}

export type RecordingStore = ReturnType<typeof createRecordingStore>;
