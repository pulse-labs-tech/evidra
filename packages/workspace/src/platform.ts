// What the workspace needs from the app that hosts it. The web app and the
// Electron renderer each pass their own implementation to createWorkspaceRouter.

import type { AskService, WorkspaceRepository } from '@evidra/core';
import type { CaptureRecorder, ProcessMeeting } from './capture/capture-machine';

export type SpeechModelStatus =
  | { state: 'missing' }
  | { state: 'partial'; bytes: number; total: number }
  | { state: 'ready' };

/** On-device transcription model (desktop only). */
export type SpeechModel = {
  name: string;
  bytes: number;
  status(): Promise<SpeechModelStatus>;
  download(onProgress: (received: number, total: number) => void): Promise<SpeechModelStatus>;
};

export type WorkspacePlatform = {
  kind: 'web' | 'desktop';
  /** Hands a generated file to the user (download on web, save dialog on desktop). */
  saveFile(name: string, content: string, type: string): Promise<'saved' | 'cancelled'>;
  /**
   * Turns a finished capture into a meeting, reporting progress 0–100.
   * Omitted → the simulated processor, which ends on the sample meeting.
   */
  processMeeting?: ProcessMeeting;
  /** Real audio capture (desktop). Omitted → recording is simulated. */
  recorder?: CaptureRecorder;
  speechModel?: SpeechModel;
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
