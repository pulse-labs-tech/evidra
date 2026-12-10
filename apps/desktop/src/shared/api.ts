// The contract between the sandboxed renderer and the main process. The
// preload exposes exactly this object as `window.evidra`; main validates every
// payload it receives. Dependency-free: the sandboxed preload bundles it.

import type { SubLanguage, TranscriptLanguage } from '@evidra/core';

export const IPC = {
  saveFile: 'file:save',
  focusWindow: 'window:focus',
  modelStatus: 'stt:model-status',
  modelDownload: 'stt:model-download',
  modelProgress: 'stt:model-progress',
  captureStart: 'capture:start',
  captureChunk: 'capture:chunk',
  captureFinish: 'capture:finish',
  captureDiscard: 'capture:discard',
  transcribe: 'stt:transcribe',
  transcribeProgress: 'stt:transcribe-progress',
  transcribeCancel: 'stt:transcribe-cancel',
  recordingPeaks: 'recordings:peaks',
  recordingDelete: 'recordings:delete',
  recordingsClear: 'recordings:clear',
  meetingLinkTake: 'link:take',
  meetingLink: 'link:meeting',
  storageGet: 'storage:get',
  storageSet: 'storage:set',
} as const;

/** Recordings play from this scheme: `evidra-media://recordings/<id>.wav` (16-bit PCM). */
export const MEDIA_SCHEME = 'evidra-media';
export const recordingUrl = (recordingId: string) =>
  `${MEDIA_SCHEME}://recordings/${recordingId}.wav`;
/** Most waveform bars main computes in one request. */
export const MAX_PEAK_BARS = 512;
/** The renderer learns the OS account name from this argument (sandboxed preloads have argv). */
export const USER_ARG = '--evidra-user=';
/** The OS's preferred languages, as JSON, in the same way. */
export const LANGUAGES_ARG = '--evidra-languages=';
/** Whether recordings and the workspace are encrypted on disk, as JSON, in the same way. */
export const ENCRYPTION_ARG = '--evidra-encryption=';

/**
 * Encryption at rest (AES-256-GCM, the key wrapped by the OS).
 * - encrypted: recordings and the workspace are encrypted; `keyStore` protects the key.
 * - unavailable: the OS has nothing to protect a key with (Linux without a keyring); files are plain.
 * - locked: encrypted data exists but its key could not be unwrapped; nothing new is saved.
 *   `reason` says which way it failed and `detail` is the technical text, for Settings and support.
 */
export type StorageLockReason =
  | 'unavailable' // the OS offers no key store right now (a locked keyring)
  | 'unreadable' // the key file is there but this account cannot unwrap it
  | 'missing'; // encrypted files exist and the key file does not

export type StorageEncryption =
  | { state: 'encrypted'; keyStore: 'dpapi' | 'keychain' | 'keyring' }
  | { state: 'unavailable' }
  | { state: 'locked'; reason: StorageLockReason; detail: string };

/** Capture format: 16 kHz mono float32 in [-1, 1] (what whisper.cpp expects). */
export const CAPTURE_SAMPLE_RATE = 16_000;
/** Largest chunk main accepts in one message (10 s). */
export const MAX_CHUNK_SAMPLES = CAPTURE_SAMPLE_RATE * 10;

export type ModelStatus =
  | { state: 'missing' }
  | { state: 'partial'; bytes: number; total: number }
  | { state: 'ready' };

/** Why a model download failed, for the person (the app words it): see @evidra/stt classifyDownloadError. */
export type ModelDownloadFailure = {
  state: 'failed';
  reason: 'offline' | 'certificate' | 'server' | 'disk' | 'integrity' | 'unknown';
  /** error codes and messages, for a support line; never translated */
  detail: string;
};
/** A failure is a value, not a rejected promise: Electron would wrap its message as "Error invoking remote method". */
export type ModelDownloadResult = ModelStatus | ModelDownloadFailure;

export type TranscribeProgress = {
  /**
   * `listening`: hearing which languages are spoken, before the transcript is made (language
   * `auto` only). `checking`: after it, the stretches the first pass lost (or heard in another
   * language) decoded again; its position is the share done, of a duration of 100.
   */
  phase: 'loading' | 'listening' | 'transcribing' | 'checking';
  /** seconds of audio transcribed (or listened to) so far */
  position: number;
  duration: number;
};

export type TranscriptSpan = { start: number; end: number; text: string };

export type TranscriptTiming = {
  audioSeconds: number;
  /** model load, 0 when the worker already had it loaded */
  loadSeconds: number;
  decodeSeconds: number;
  /** decode / audio; large-v3 on a 6-core i5 measured 1.67, turbo-vi 0.7-0.8 */
  realTimeFactor: number;
  threads: number;
  whisperVersion: string;
};

/** What the person chose for their meetings: the main language (or `auto`), and the one they mix in. */
export type TranscribeRequest = { language: TranscriptLanguage; subLanguage: SubLanguage };

export type TranscriptResult = {
  spans: TranscriptSpan[];
  /** the language it was transcribed in (a Whisper code): the main one, or the one `auto` found */
  language: string;
  timing: TranscriptTiming;
  /** seconds covered by invented text the guard dropped (guard.ts); 0 almost always */
  suppressedSeconds: number;
  /** seconds of invented text that a second listen replaced with what was said (redecode.ts) */
  recoveredSeconds: number;
  /** stretches heard in a language other than `language` and transcribed in it (multilingual.ts), by language */
  otherLanguages: { language: string; seconds: number }[];
};

/** Why a transcription did not finish; the renderer words each one (a code, not text: see transcribe-error.ts). */
export type TranscribeFailureCode =
  | 'model-missing' // the speech model is not downloaded
  | 'recording-missing' // the recording was deleted
  | 'cancelled'
  | 'cpu-unsupported' // the processor lacks instructions the engine uses (often a virtual machine that hides them); detail names them
  | 'out-of-memory' // the system ended the transcription process, almost surely for memory
  | 'crashed' // the transcription process stopped; detail has its signal, exit code and last words
  | 'failed'; // anything else; detail has the message

export type TranscribeOutcome =
  | ({ state: 'done' } & TranscriptResult)
  | { state: 'failed'; code: TranscribeFailureCode; detail: string };

/** An evidra://meeting/new link from the browser extension: the meeting open in the browser. */
export type MeetingLink = { title?: string; url?: string };

export type DesktopApi = {
  platform: NodeJS.Platform;
  /** the OS account name, the profile's starting name */
  userName: string;
  /** the OS's preferred languages, most preferred first (BCP 47 tags); empty when unknown */
  systemLanguages: readonly string[];
  /** whether what this app keeps on disk (recordings, the workspace) is encrypted */
  encryption: StorageEncryption;
  /**
   * The workspace document, kept in a file in the app's data folder (localStorage is capped at
   * a few megabytes). Reads are synchronous; writes go to disk shortly after.
   */
  storage: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  };
  saveFile(name: string, content: string): Promise<'saved' | 'cancelled'>;
  /** Brings the window forward: what a click on a notification does before it opens the page. */
  focusWindow(): void;
  speechModel: {
    name: string;
    bytes: number;
    status(): Promise<ModelStatus>;
    download(onProgress: (received: number, total: number) => void): Promise<ModelDownloadResult>;
  };
  /** Recording: the renderer captures and converts, main writes it to disk. */
  capture: {
    /** whether system audio (loopback) can be captured next to the microphone */
    systemAudio: boolean;
    /** Opens a recording file; returns its id. */
    start(): Promise<string>;
    append(recordingId: string, samples: Float32Array): void;
    finish(recordingId: string): Promise<{ seconds: number }>;
    discard(recordingId: string): Promise<void>;
  };
  /** On-device transcription (Whisper large-v3-turbo (Vietnamese fine-tune), whisper.cpp v1.9.1) in a utility process. */
  transcription: {
    run(
      recordingId: string,
      request: TranscribeRequest,
      onProgress: (progress: TranscribeProgress) => void,
    ): Promise<TranscribeOutcome>;
    cancel(recordingId: string): Promise<void>;
  };
  /** Meeting links the browser extension opens this app with. */
  meetingLink: {
    /** The link the app was started with, once; null when there is none. */
    take(): Promise<MeetingLink | null>;
    /** Links that arrive while the app runs; returns the unsubscribe. */
    subscribe(onLink: (link: MeetingLink) => void): () => void;
  };
  /** Finished recordings on disk (a meeting's id is its recording's id). */
  recordings: {
    url(recordingId: string): string;
    /** RMS loudness per bar, 0–1; null when the file is gone */
    peaks(recordingId: string, bars: number): Promise<number[] | null>;
    delete(recordingId: string): Promise<void>;
    clear(): Promise<void>;
  };
};
