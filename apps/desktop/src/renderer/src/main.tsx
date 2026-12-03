import { createLocalRepository, createTranscriptSearch } from '@evidra/core';
import { createWorkspaceRouter, WorkspaceApp } from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createProcessMeeting } from './capture/process-meeting';
import { createDesktopRecorder } from './capture/recorder';
import './index.css';

// Real data only: no sample workspace (any left by an earlier version is
// removed), meetings come from recordings and uploads transcribed here.
const repository = createLocalRepository({
  storage: localStorage,
  seed: 'empty',
  profile: {
    name: window.evidra.userName.trim() || 'You',
    workspace: 'My workspace',
    language: 'vi',
  },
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
      demo: false,
      saveFile: (name, content) => window.evidra.saveFile(name, content),
      speechModel: window.evidra.speechModel,
      recorder,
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
