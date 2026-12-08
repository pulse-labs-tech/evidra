// Runs sandboxed with context isolation: the renderer gets this narrow API
// and nothing else from Node or Electron.

import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { SPEECH_MODELS } from '@evidra/stt/models';
import {
  type DesktopApi,
  IPC,
  type MeetingLink,
  type ModelStatus,
  recordingUrl,
  type TranscribeProgress,
  type TranscriptResult,
  LANGUAGES_ARG,
  USER_ARG,
} from '../shared/api';

/** The languages main passed in, or none if the argument is missing or malformed. */
function systemLanguages(): readonly string[] {
  const raw = process.argv.find((a) => a.startsWith(LANGUAGES_ARG))?.slice(LANGUAGES_ARG.length);
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((tag) => typeof tag === 'string') : [];
  } catch {
    return [];
  }
}

const api: DesktopApi = {
  platform: process.platform,
  userName: process.argv.find((a) => a.startsWith(USER_ARG))?.slice(USER_ARG.length) ?? '',
  systemLanguages: systemLanguages(),
  storage: {
    getItem: (key) => ipcRenderer.sendSync(IPC.storageGet, key) as string | null,
    setItem: (key, value) => ipcRenderer.send(IPC.storageSet, { key, value }),
  },
  saveFile: (name, content) => ipcRenderer.invoke(IPC.saveFile, { name, content }),
  speechModel: {
    // PhoWhisper medium on whisper.cpp with our own pipeline; Settings credits both
    name: 'Evidra Voice',
    // PhoWhisper plus the Silero VAD model it needs for timestamps
    bytes: SPEECH_MODELS.reduce((n, m) => n + m.bytes, 0),
    status: () => ipcRenderer.invoke(IPC.modelStatus) as Promise<ModelStatus>,
    async download(onProgress) {
      const listener = (_e: IpcRendererEvent, received: number, total: number) =>
        onProgress(received, total);
      ipcRenderer.on(IPC.modelProgress, listener);
      try {
        return (await ipcRenderer.invoke(IPC.modelDownload)) as ModelStatus;
      } finally {
        ipcRenderer.removeListener(IPC.modelProgress, listener);
      }
    },
  },
  capture: {
    systemAudio: process.platform === 'win32',
    start: () => ipcRenderer.invoke(IPC.captureStart) as Promise<string>,
    append: (recordingId, samples) => ipcRenderer.send(IPC.captureChunk, { recordingId, samples }),
    finish: (recordingId) =>
      ipcRenderer.invoke(IPC.captureFinish, recordingId) as Promise<{ seconds: number }>,
    discard: (recordingId) => ipcRenderer.invoke(IPC.captureDiscard, recordingId) as Promise<void>,
  },
  transcription: {
    async run(recordingId, onProgress) {
      const listener = (_e: IpcRendererEvent, id: string, progress: TranscribeProgress) => {
        if (id === recordingId) onProgress(progress);
      };
      ipcRenderer.on(IPC.transcribeProgress, listener);
      try {
        return (await ipcRenderer.invoke(IPC.transcribe, recordingId)) as TranscriptResult;
      } finally {
        ipcRenderer.removeListener(IPC.transcribeProgress, listener);
      }
    },
    cancel: (recordingId) => ipcRenderer.invoke(IPC.transcribeCancel, recordingId) as Promise<void>,
  },
  meetingLink: {
    take: () => ipcRenderer.invoke(IPC.meetingLinkTake) as Promise<MeetingLink | null>,
    subscribe(onLink) {
      const listener = (_e: IpcRendererEvent, link: MeetingLink) => onLink(link);
      ipcRenderer.on(IPC.meetingLink, listener);
      return () => ipcRenderer.removeListener(IPC.meetingLink, listener);
    },
  },
  recordings: {
    url: recordingUrl,
    peaks: (recordingId, bars) =>
      ipcRenderer.invoke(IPC.recordingPeaks, { recordingId, bars }) as Promise<number[] | null>,
    delete: (recordingId) => ipcRenderer.invoke(IPC.recordingDelete, recordingId) as Promise<void>,
    clear: () => ipcRenderer.invoke(IPC.recordingsClear) as Promise<void>,
  },
};

contextBridge.exposeInMainWorld('evidra', api);
