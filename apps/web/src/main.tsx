import { createLocalRepository, createTranscriptSearch } from '@evidra/core';
import { createWorkspaceRouter, downloadFile, WorkspaceApp } from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// Real data only. The browser keeps an empty workspace in local storage:
// recording and transcription need the desktop app, so nothing is simulated.
const repository = createLocalRepository({
  storage: localStorage,
  profile: { name: 'You', workspace: 'My workspace', language: 'vi' },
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
