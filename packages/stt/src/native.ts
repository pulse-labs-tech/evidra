// Types for native/build/Release/evidra_whisper.node (see
// native/src/addon.cc). The addon is loaded in a utility process only: model
// load and decoding are CPU-bound for minutes and must never run on Electron's
// main thread.

import { PHOWHISPER_DECODE } from './models';

export type NativeSegment = {
  index: number;
  total: number;
  /** seconds from the start of the audio, from VAD (PhoWhisper has no timestamp tokens) */
  start: number;
  end: number;
  text: string;
};

export type TranscribeStats = {
  segments: number;
  audioSeconds: number;
  vadMs: number;
  decodeMs: number;
};

export type TranscribeOptions = {
  language: string;
  speechPadMs: number;
  minSilenceDurationMs: number;
  maxSpeechDurationS: number;
  mergeGapMs: number;
};

export interface NativeTranscriber {
  /** samples: 16 kHz mono float32 in [-1, 1] */
  transcribe(
    samples: Float32Array,
    options: TranscribeOptions,
    onSegment: (segment: NativeSegment) => void,
  ): Promise<TranscribeStats>;
  abort(): void;
  /** whisper_free + whisper_vad_free; required, native memory is not GC'd */
  free(): void;
}

export type WhisperAddon = {
  Transcriber: new (options: {
    model: string;
    vadModel: string;
    threads?: number;
  }) => NativeTranscriber;
  whisperVersion: string;
  systemInfo: string;
};

export const ADDON_FILE = 'evidra_whisper.node';

/** The pinned decode settings in the addon's shape. */
export const transcribeOptions = (): TranscribeOptions => ({
  language: PHOWHISPER_DECODE.language,
  ...PHOWHISPER_DECODE.vad,
});

/** Real-time factor: processing time over audio time (lower is faster). */
export const realTimeFactor = (stats: TranscribeStats) =>
  stats.audioSeconds > 0 ? (stats.vadMs + stats.decodeMs) / 1000 / stats.audioSeconds : 0;
