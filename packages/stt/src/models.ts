// Pinned speech model. Rules (see .claude/skills/desktop-stt-large-v3):
// the URL is pinned (a commit SHA, or a release tag whose asset is never replaced), never a
// branch; every byte is verified by SHA-256 before the file is used. Desktop ships one model.

export type ModelSpec = {
  id: string;
  file: string;
  url: string;
  sha256: string;
  bytes: number;
};

/**
 * whisper-large-v3-turbo-vi by HNguyen05 (MIT; commit ea71f700), OpenAI's whisper-large-v3-turbo
 * (MIT) fine-tuned for Vietnamese, converted with whisper.cpp's convert-h5-to-ggml.py and quantized
 * to q5_0 (whisper-quantize). Hosted as the `models-v1` release of this repository: the source
 * safetensors has SHA-256 52054e27fdbdfbbfda6e303a25c9b6686d9e3d5b4ab7caae9ee0d280f58c7b92.
 */
export const WHISPER_TURBO_VI: ModelSpec = {
  id: 'whisper-large-v3-turbo-vi-q5_0',
  file: 'ggml-turbo-vi-q5_0.bin',
  url: 'https://github.com/pulse-labs-tech/evidra/releases/download/models-v1/ggml-turbo-vi-q5_0.bin',
  sha256: '834d21a8e4ca234091a63f241f4477ec5ac4ce423dcdec6e9eeab604d847dde8',
  bytes: 574_041_195,
};

/** Everything the desktop app downloads before it can transcribe. */
export const SPEECH_MODELS = [WHISPER_TURBO_VI] as const;

/** Files of earlier engines (PhoWhisper + Silero VAD, then Whisper large-v3); removed once the new model is ready. */
export const LEGACY_MODEL_FILES = [
  'ggml-phowhisper-medium-q5_0.bin',
  'ggml-silero-v6.2.0.bin',
  'ggml-large-v3-q5_0.bin',
] as const;

/**
 * whisper.cpp decode settings, the whisper-cli flags `-l vi -bs 1 -bo 1 -ml 80 -sow
 * -mc 0 -sns -nth 0.8` with no VAD. Each one changes the transcript without any
 * error, so change one at a time and measure.
 */
export const WHISPER_DECODE = {
  language: 'vi',
  /** the recording is 16 kHz mono float32 */
  sampleRate: 16_000,
  channels: 1,
  /**
   * 1 = greedy, best_of 1. The handoff says beam 5, but on the 20:06 reference recording
   * (08/12/2026) beam 5 lost 10 windows to invented text (3192 words, RTF 1.69) and greedy 3
   * (3483 words, RTF 1.00, less RAM).
   */
  beamSize: 1,
  /** segment length in characters; segments split on a word, never inside one */
  maxSegmentChars: 80,
  /** a window whose no-speech probability is above this is skipped */
  noSpeechThreshold: 0.8,
} as const;

/**
 * Decode threads: one per physical core, as measured (6 on a 6-core i5).
 * Node reports logical cores, so halve hyper-threaded counts.
 */
export const decodeThreads = (logicalCores: number) =>
  Math.max(1, Math.min(8, logicalCores >= 8 ? Math.floor(logicalCores / 2) : logicalCores));
