// Messages between main (transcription.ts) and the utility process
// (stt-worker.ts). Both sides are ours; the renderer never talks to the worker.

import type {
  Attempt,
  Heard,
  NativeSegment,
  Stretch,
  TranscribeOptions,
  TranscribeStats,
} from '@evidra/stt';

export type ToWorker =
  | {
      type: 'transcribe';
      addonPath: string;
      modelPath: string;
      threads: number;
      /** the recording: 16 kHz float32, encrypted (at-rest.ts) when `fileKey` is given */
      pcmPath: string;
      /** base64; the key of this one file, never the data key */
      fileKey?: string;
      options: TranscribeOptions;
      /** how to hear a lost stretch again (@evidra/stt redecode); none: the first pass stands */
      attempts: Attempt[];
    }
  | { type: 'abort' };

export type FromWorker =
  | { type: 'loaded'; loadMs: number; whisperVersion: string }
  | { type: 'progress'; percent: number }
  | { type: 'segment'; segment: NativeSegment }
  /** the stretches the first pass lost, heard again: what came back for each (empty: nothing healthy) */
  | { type: 'redone'; redone: { stretch: Stretch; segments: Heard[] }[] }
  | { type: 'done'; stats: TranscribeStats }
  | { type: 'error'; message: string };
