import { createLocalRepository, createTranscriptSearch } from '@evidra/core';
import { bootLocale } from '@evidra/i18n';
import {
  createWorkspaceRouter,
  defaultProfile,
  downloadFile,
  WorkspaceApp,
} from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// before the first render: the language is known (and <html lang> set) before anything paints
bootLocale();

// Real data only. The browser keeps an empty workspace in local storage:
// recording and transcription need the desktop app, so nothing is simulated.
const repository = createLocalRepository({
  storage: localStorage,
  profile: defaultProfile(),
});
const router = createWorkspaceRouter({
  services: {
    repository,
    ask: createTranscriptSearch(repository),
    platform: { kind: 'web', saveFile: downloadFile },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceApp router={router} />
  </StrictMode>,
);
