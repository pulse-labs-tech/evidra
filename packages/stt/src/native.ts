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

/** The language whisper hears in one range of a recording. */
export type LanguageHeard = {
  /** the range, in seconds of the recording */
  start: number;
  end: number;
  /** a Whisper code (`vi`, `en`) and how sure whisper is of it, 0–1 */
  language: string;
  probability: number;
  /** the runner-up */
  second: string;
  secondProbability: number;
  /** what listening to this range cost */
  ms: number;
};

export interface NativeTranscriber {
  /** samples: 16 kHz mono float32 in [-1, 1]; onProgress gets 0–100 */
  transcribe(
    samples: Float32Array,
    options: TranscribeOptions,
    onSegment: (segment: NativeSegment) => void,
    onProgress: (percent: number) => void,
  ): Promise<TranscribeStats>;
  /**
   * Which language each range of `samples` (`[start, end]` in seconds, at most 30 s each) is in:
   * one pass of the encoder per range and no text. The model's own answer to "what is this?".
   * `audioCtx` is the encoder's size in frames, 50 a second (0: whisper's 1500, a whole window):
   * a range of 10 s read at 500 costs a third. Probes run on a whisper state of their own, freed
   * when a transcribe starts, so the transcript that follows is the one it would be without them.
   */
  detectLanguages(
    samples: Float32Array,
    ranges: [number, number][],
    options?: { audioCtx?: number },
  ): Promise<LanguageHeard[]>;
  abort(): void;
  /** whisper_free; required, native memory is not GC'd */
  free(): void;
}

export type WhisperAddon = {
  Transcriber: new (options: { model: string; threads?: number }) => NativeTranscriber;
  /**
   * Silero VAD over `samples` (16 kHz mono): the probability of speech in each 32 ms frame
   * (`VAD_FRAME` samples). Nothing is cut or decoded; `model` is the Silero ggml file.
   */
  speechProbabilities?(
    samples: Float32Array,
    options: { model: string; threads?: number },
  ): Promise<Float32Array>;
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
