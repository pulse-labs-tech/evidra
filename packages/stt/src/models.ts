// Pinned speech model. Rules (see .claude/skills/desktop-stt-large-v3):
// the URL is pinned to a commit SHA, never a branch; every byte is verified by
// SHA-256 before the file is used. Desktop ships one model.

export type ModelSpec = {
  id: string;
  file: string;
  url: string;
  sha256: string;
  bytes: number;
};

const WHISPER_MODELS_COMMIT = '5359861c739e955e79d9a303bcbc70fb988958b1';

/** OpenAI Whisper large-v3, ggml q5_0 (whisper.cpp's own conversion). */
export const WHISPER_LARGE_V3: ModelSpec = {
  id: 'whisper-large-v3-q5_0',
  file: 'ggml-large-v3-q5_0.bin',
  url: `https://huggingface.co/ggerganov/whisper.cpp/resolve/${WHISPER_MODELS_COMMIT}/ggml-large-v3-q5_0.bin`,
  sha256: 'd75795ecff3f83b5faa89d1900604ad8c780abd5739fae406de19f23ecd98ad1',
  bytes: 1_081_140_203,
};

/** Everything the desktop app downloads before it can transcribe. */
export const SPEECH_MODELS = [WHISPER_LARGE_V3] as const;

/** Files of the previous engine (PhoWhisper + Silero VAD); removed once the new model is ready. */
export const LEGACY_MODEL_FILES = [
  'ggml-phowhisper-medium-q5_0.bin',
  'ggml-silero-v6.2.0.bin',
] as const;

/**
 * whisper.cpp decode settings, the whisper-cli flags `-l vi -bs 5 -ml 80 -sow
 * -mc 0 -sns -nth 0.8` with no VAD. Each one changes the transcript without any
 * error, so change one at a time and measure.
 */
export const WHISPER_DECODE = {
  language: 'vi',
  /** the recording is 16 kHz mono float32 */
  sampleRate: 16_000,
  channels: 1,
  /** beam search width (whisper-cli default) */
  beamSize: 5,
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
