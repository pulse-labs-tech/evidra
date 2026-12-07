import { createLocalRepository, createTranscriptSearch, type KeyValueStorage } from '@evidra/core';
import { bootLocale } from '@evidra/i18n';
import { createWorkspaceRouter, defaultProfile, WorkspaceApp } from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createProcessMeeting } from './capture/process-meeting';
import { createDesktopRecorder } from './capture/recorder';
import './index.css';

// before the first render; the OS's languages come from main (Chromium's own can miss them)
bootLocale(window.evidra.systemLanguages);

// The workspace lives in a file in the app's data folder (localStorage is capped at a few
// megabytes). Versions up to 0.4 kept it in localStorage: that copy is read until the
// first change writes the file, and is left in place as it was.
const storage: KeyValueStorage = {
  getItem: (key) => window.evidra.storage.getItem(key) ?? localStorage.getItem(key),
  setItem: (key, value) => window.evidra.storage.setItem(key, value),
};

// Real data only: the workspace starts empty (sample data left by an earlier version is
// removed), meetings come from recordings and uploads transcribed here.
const repository = createLocalRepository({
  storage,
  profile: defaultProfile(window.evidra.userName),
});
// real capture: microphone (+ system audio on Windows) and uploaded files → on-device PhoWhisper
const recorder = createDesktopRecorder(window.evidra.capture);
const router = createWorkspaceRouter({
  services: {
    repository,
    // answers are the transcript passages that match; no AI model is connected
    ask: createTranscriptSearch(repository),
    platform: {
      kind: 'desktop',
      saveFile: (name, content) => window.evidra.saveFile(name, content),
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
