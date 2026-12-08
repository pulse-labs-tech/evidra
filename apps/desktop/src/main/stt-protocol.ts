// Messages between main (transcription.ts) and the utility process
// (stt-worker.ts). Both sides are ours; the renderer never talks to the worker.

import type { NativeSegment, TranscribeOptions, TranscribeStats } from '@evidra/stt';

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
    }
  | { type: 'abort' };

export type FromWorker =
  | { type: 'loaded'; loadMs: number; whisperVersion: string }
  | { type: 'progress'; percent: number }
  | { type: 'segment'; segment: NativeSegment }
  | { type: 'done'; stats: TranscribeStats }
  | { type: 'error'; message: string };
