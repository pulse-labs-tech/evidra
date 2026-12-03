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
  url: 'https://huggingface.co/ggml-org/whisper-vad/resolve/9ffd54a1e1ee413ddf265af9913beaf518d1639b/ggml-silero-v6.2.0.bin',
  // matches Hugging Face's X-Linked-ETag for this commit (checked 03/12/2026)
  sha256: '2aa269b785eeb53a82983a20501ddf7c1d9c48e33ab63a41391ac6c9f7fb6987',
  bytes: 885_098,
};

/** Everything the desktop app downloads before it can transcribe. */
export const SPEECH_MODELS = [PHOWHISPER_MEDIUM, SILERO_VAD] as const;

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
  /**
   * Tuned VAD (-vp 200 -vsd 300); the default 30 ms pad clips word onsets.
   * Segments closer than mergeGapMs are decoded together (Evidra, 03/12/2026:
   * one whisper call per short fragment ran at RTF 2.19 instead of ~0.9 and
   * split sentences), up to maxSpeechDurationS so a group fits whisper's 30 s
   * window with its pads. Each group's start/end come from VAD.
   */
  vad: { speechPadMs: 200, minSilenceDurationMs: 300, maxSpeechDurationS: 28, mergeGapMs: 1000 },
} as const;

/**
 * Decode threads: one per physical core, as measured (6 on a 6-core i5).
 * Node reports logical cores, so halve hyper-threaded counts.
 */
export const decodeThreads = (logicalCores: number) =>
  Math.max(1, Math.min(8, logicalCores >= 8 ? Math.floor(logicalCores / 2) : logicalCores));
