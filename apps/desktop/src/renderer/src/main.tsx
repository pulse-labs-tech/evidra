import { createLocalRepository, createSampleAskService } from '@evidra/core';
import { createWorkspaceRouter, WorkspaceApp } from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createProcessMeeting } from './capture/process-meeting';
import { createDesktopRecorder } from './capture/recorder';
import './index.css';

const repository = createLocalRepository({ storage: localStorage });
// real capture: microphone (+ system audio on Windows) → on-device PhoWhisper
const recorder = createDesktopRecorder(window.evidra.capture);
const router = createWorkspaceRouter({
  services: {
    repository,
    ask: createSampleAskService(() => repository.listSegments('product')),
    platform: {
      kind: 'desktop',
      saveFile: (name, content) => window.evidra.saveFile(name, content),
      speechModel: window.evidra.speechModel,
      recorder,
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
