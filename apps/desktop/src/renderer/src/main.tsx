import { createLocalRepository, createTranscriptSearch, STORAGE_KEY } from '@evidra/core';
import { bootLocale } from '@evidra/i18n';
import {
  createBrowserNotifier,
  createWorkspaceRouter,
  defaultProfile,
  WorkspaceApp,
} from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createProcessMeeting } from './capture/process-meeting';
import { createDesktopRecorder } from './capture/recorder';
import './index.css';

// before the first render; the OS's languages come from main (Chromium's own can miss them)
bootLocale(window.evidra.systemLanguages);

// The workspace lives in a file in the app's data folder, encrypted (localStorage is capped
// at a few megabytes, and Chromium keeps it unencrypted). Versions up to 0.4 kept it in
// localStorage: that copy is handed to the file now and removed on a later launch, once the
// file has it, so it is never the only copy.
const legacy = localStorage.getItem(STORAGE_KEY);
if (legacy !== null) {
  if (window.evidra.storage.getItem(STORAGE_KEY) === null) {
    window.evidra.storage.setItem(STORAGE_KEY, legacy);
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}
const storage = window.evidra.storage;

// Real data only: the workspace starts empty (sample data left by an earlier version is
// removed), meetings come from recordings and uploads transcribed here.
const repository = createLocalRepository({
  storage,
  profile: defaultProfile(window.evidra.userName),
});
// real capture: microphone (+ system audio on Windows) and uploaded files → on-device Whisper large-v3-turbo (Vietnamese fine-tune)
const recorder = createDesktopRecorder(window.evidra.capture);
const router = createWorkspaceRouter({
  services: {
    repository,
    // answers are the transcript passages that match; no AI model is connected
    ask: createTranscriptSearch(repository),
    platform: {
      kind: 'desktop',
      encryption: window.evidra.encryption,
      saveFile: (name, content) => window.evidra.saveFile(name, content),
      // transcription runs long: a system notification says when it is done (Settings turns it on)
      notifier: createBrowserNotifier(() => window.evidra.focusWindow()),
      speechModel: window.evidra.speechModel,
      recorder,
      meetingLink: window.evidra.meetingLink,
      recordings: window.evidra.recordings,
      processMeeting: createProcessMeeting({
        api: window.evidra.transcription,
        recorder,
        repository,
      }),
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceApp router={router} />
  </StrictMode>,
);
