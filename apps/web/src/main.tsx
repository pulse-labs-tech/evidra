import { createLocalRepository, createTranscriptSearch } from '@evidra/core';
import { bootLocale } from '@evidra/i18n';
import {
  createWorkspaceRouter,
  defaultProfile,
  downloadFile,
  offerSampleMeeting,
  WorkspaceApp,
} from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// before the first render: the language is known (and <html lang> set) before anything paints
bootLocale();

// The browser keeps a workspace in local storage. Recording and transcription need the desktop
// app, so nothing here is simulated, except one clearly tagged sample meeting on a first visit
// (see `offerSampleMeeting`: offered once, and gone for good once it is deleted).
const repository = createLocalRepository({
  storage: localStorage,
  profile: defaultProfile(),
});
// before the first render, so Home opens with the sample instead of flashing empty
await offerSampleMeeting(repository, localStorage);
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
