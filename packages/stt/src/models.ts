// Pinned speech models. Rules (see .claude/skills/desktop-stt-phowhisper):
// URLs are pinned to a commit SHA, never a branch; every byte is verified by
// SHA-256 before the file is used. Desktop ships medium only.

export type ModelSpec = {
  id: string;
  file: string;
  url: string;
  sha256: string;
  bytes: number;
};

const PHOWHISPER_COMMIT = 'f8428dcf139efb71ca8c38015ec3451f11953892';

export const PHOWHISPER_MEDIUM: ModelSpec = {
  id: 'phowhisper-medium-q5_0',
  file: 'ggml-phowhisper-medium-q5_0.bin',
  url: `https://huggingface.co/ben7697/phowhisper-ggml/resolve/${PHOWHISPER_COMMIT}/ggml-phowhisper-medium-q5_0.bin`,
  sha256: 'e2cd4ceda28646fc74e48f171fad8ebd75e0ab06817d70349bc42ae2335bfc27',
  bytes: 539_212_484,
};

/** Silero VAD for segment timestamps (PhoWhisper has no timestamp tokens). */
export const SILERO_VAD: ModelSpec = {
  id: 'silero-v6.2.0',
  file: 'ggml-silero-v6.2.0.bin',
  url: 'https://huggingface.co/ggml-org/whisper-vad/resolve/main/ggml-silero-v6.2.0.bin',
  // TODO(stt): pin to a commit and record its SHA-256 before shipping VAD
  sha256: '',
  bytes: 885_098,
};

/**
 * whisper.cpp decode settings for PhoWhisper. Each one fails silently when
 * wrong (no crash, just a worse transcript) — measured on FLEURS vi_vn:
 * timestamps on costs small 20 WER points; turning fallback off loops.
 */
export const PHOWHISPER_DECODE = {
  language: 'vi',
  noTimestamps: true,
  /** keep whisper.cpp's default; 0 disables fallback and causes repetition loops */
  temperatureInc: 0.2,
  sampleRate: 16_000,
  channels: 1,
  vad: { speechPadMs: 200, minSilenceDurationMs: 300 },
} as const;
