// Recordings on disk: raw 16 kHz mono float32 (`<id>.f32`) appended chunk by
// chunk while the meeting runs, so a long meeting never sits in one IPC message
// or in renderer memory, and the transcription worker reads the file itself.

import { randomUUID } from 'node:crypto';
import { createWriteStream, type WriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { finished } from 'node:stream/promises';
import { CAPTURE_SAMPLE_RATE } from '../shared/api';

/** Four hours of audio (~920 MB); a runaway recording stops growing there. */
const MAX_SAMPLES = CAPTURE_SAMPLE_RATE * 60 * 60 * 4;

type Open = { stream: WriteStream; samples: number };

export function createRecordingStore(directory: string) {
  const open = new Map<string, Open>();
  const lengths = new Map<string, number>();
  const path = (id: string) => join(directory, `${id}.f32`);

  return {
    path,

    async start() {
      await mkdir(directory, { recursive: true });
      const id = randomUUID();
      open.set(id, { stream: createWriteStream(path(id)), samples: 0 });
      return id;
    },

    /** false when the recording is not open (finished, discarded, or full) */
    append(id: string, samples: Float32Array) {
      const recording = open.get(id);
      if (!recording || recording.samples + samples.length > MAX_SAMPLES) return false;
      recording.stream.write(Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
      recording.samples += samples.length;
      return true;
    },

    async finish(id: string) {
      const recording = open.get(id);
      if (recording) {
        open.delete(id);
        recording.stream.end();
        await finished(recording.stream);
        lengths.set(id, recording.samples);
      }
      const samples = lengths.get(id);
      if (samples === undefined) throw new Error('Unknown recording');
      return { seconds: samples / CAPTURE_SAMPLE_RATE };
    },

    has: (id: string) => lengths.has(id),

    async discard(id: string) {
      const recording = open.get(id);
      open.delete(id);
      lengths.delete(id);
      recording?.stream.destroy();
      await rm(path(id), { force: true });
    },
  };
}

export type RecordingStore = ReturnType<typeof createRecordingStore>;
