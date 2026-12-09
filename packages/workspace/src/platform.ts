// What the workspace needs from the app that hosts it. The web app and the
// Electron renderer each pass their own implementation to createWorkspaceRouter.

import type { AskService, WorkspaceRepository } from '@evidra/core';
import type { CaptureRecorder, ProcessMeeting } from './capture/capture-machine';

export type SpeechModelStatus =
  | { state: 'missing' }
  | { state: 'partial'; bytes: number; total: number }
  | { state: 'ready' };

/** Why a model download failed; the app words each one (see useErrorText). */
export type SpeechModelFailureReason =
  | 'offline'
  | 'certificate'
  | 'server'
  | 'disk'
  | 'integrity'
  | 'unknown';

/** What a download ends with: the new status, or a failure (a value, so its reason survives IPC). */
export type SpeechModelDownload =
  | SpeechModelStatus
  | { state: 'failed'; reason: SpeechModelFailureReason; detail: string };

/** On-device transcription model (desktop only). */
export type SpeechModel = {
  name: string;
  bytes: number;
  status(): Promise<SpeechModelStatus>;
  download(onProgress: (received: number, total: number) => void): Promise<SpeechModelDownload>;
};

/** Audio of meetings transcribed on this device; a meeting's id is its recording's id. */
export type RecordingFiles = {
  /** what an <audio> element plays */
  url(meetingId: string): string;
  /** loudness per bar (0–1) for the waveform; null when the recording is gone */
  peaks(meetingId: string, bars: number): Promise<number[] | null>;
  delete(meetingId: string): Promise<void>;
  /** every recording on this device */
  clear(): Promise<void>;
};

/**
 * Whether what the app keeps on this device is encrypted at rest (desktop: AES-256-GCM, the key
 * protected by the OS). `locked`: encrypted data exists but its key could not be unlocked; `reason`
 * is how it failed and `detail` the technical text (shown small, for support).
 */
export type StorageEncryption =
  | { state: 'encrypted'; keyStore: 'dpapi' | 'keychain' | 'keyring' }
  | { state: 'unavailable' }
  | { state: 'locked'; reason: 'unavailable' | 'unreadable' | 'missing'; detail: string };

/**
 * Whether the system may show Evidra's notifications: `prompt` is not asked yet, `denied` is a
 * choice only the person can undo (in the browser's or the OS's settings), `unsupported` has no
 * notifications at all.
 */
export type NotifyPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

/** What a system notification says; a notice with the same `tag` replaces the one still showing. */
export type SystemNotice = { title: string; body: string; tag: string };

/** Notifications from the system (a toast on Windows, the Notification Centre on macOS). */
export type SystemNotifier = {
  permission(): NotifyPermission;
  /** Asks the system; must come from a click. Resolves to the answer. */
  request(): Promise<NotifyPermission>;
  /** Shows `notice`; `onOpen` runs when the person clicks it, once Evidra is brought forward. */
  show(notice: SystemNotice, onOpen?: () => void): void;
  /** Whether Evidra is what the person is looking at now (then there is nothing to announce). */
  foreground(): boolean;
  /** Calls `listener` when the permission may have changed; returns the way to stop. */
  subscribe(listener: () => void): () => void;
};

export type WorkspacePlatform = {
  kind: 'web' | 'desktop';
  /** Omitted: this host cannot notify, and Settings does not offer it. */
  notifier?: SystemNotifier;
  /** Omitted (web): nothing is encrypted, and Settings says so. */
  encryption?: StorageEncryption;
  /** Hands a generated file to the user (download on web, save dialog on desktop). */
  saveFile(name: string, content: string, type: string): Promise<'saved' | 'cancelled'>;
  /**
   * Turns a finished capture into a meeting, reporting progress 0–100.
   * Omitted (web) → capture is unavailable and says the desktop app is needed.
   */
  processMeeting?: ProcessMeeting;
  /** Real audio capture (desktop). Omitted (web) → nothing can be recorded here. */
  recorder?: CaptureRecorder;
  speechModel?: SpeechModel;
  /** Meeting links the browser extension opens the app with (desktop). */
  meetingLink?: {
    take(): Promise<{ title?: string; url?: string } | null>;
    subscribe(onLink: (link: { title?: string; url?: string }) => void): () => void;
  };
  recordings?: RecordingFiles;
};

export type WorkspaceServices = {
  repository: WorkspaceRepository;
  ask: AskService;
  platform: WorkspacePlatform;
};

/** Browser download through a temporary object URL. */
export const downloadFile: WorkspacePlatform['saveFile'] = async (name, content, type) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
  return 'saved';
};
