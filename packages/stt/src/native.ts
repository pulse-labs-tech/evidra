// Types for native/build/Release/evidra_whisper.node (see
// native/src/addon.cc). The addon is loaded in a utility process only: model
// load and decoding are CPU-bound for minutes and must never run on Electron's
// main thread.

import { WHISPER_DECODE } from './models';

export type NativeSegment = {
  index: number;
  /** seconds from the start of the audio, from whisper's token timestamps */
  start: number;
  end: number;
  text: string;
  /** mean probability whisper gave the words of the segment (0–1): how sure it was */
  confidence: number;
};

export type TranscribeStats = {
  segments: number;
  audioSeconds: number;
  decodeMs: number;
  /** the language it was decoded in: the one asked for, or the one detected for `auto` */
  language: string;
};

export type TranscribeOptions = {
  language: string;
  beamSize: number;
  maxSegmentChars: number;
  noSpeechThreshold: number;
  /** text read before every window as if just said; spelling and register follow it. Omitted: none */
  initialPrompt?: string;
};

export interface NativeTranscriber {
  /** samples: 16 kHz mono float32 in [-1, 1]; onProgress gets 0–100 */
  transcribe(
    samples: Float32Array,
    options: TranscribeOptions,
    onSegment: (segment: NativeSegment) => void,
    onProgress: (percent: number) => void,
  ): Promise<TranscribeStats>;
  abort(): void;
  /** whisper_free; required, native memory is not GC'd */
  free(): void;
}

export type WhisperAddon = {
  Transcriber: new (options: { model: string; threads?: number }) => NativeTranscriber;
  whisperVersion: string;
  systemInfo: string;
};

export const ADDON_FILE = 'evidra_whisper.node';

/**
 * The pinned decode settings in the addon's shape, for a language (a Whisper code, or `auto`):
 * Vietnamese until a meeting says otherwise.
 */
export const transcribeOptions = (
  language: string = WHISPER_DECODE.language,
): TranscribeOptions => ({
  language,
  beamSize: WHISPER_DECODE.beamSize,
  maxSegmentChars: WHISPER_DECODE.maxSegmentChars,
  noSpeechThreshold: WHISPER_DECODE.noSpeechThreshold,
});

/** Real-time factor: decode time over audio time (lower is faster). */
export const realTimeFactor = (stats: TranscribeStats) =>
  stats.audioSeconds > 0 ? stats.decodeMs / 1000 / stats.audioSeconds : 0;
