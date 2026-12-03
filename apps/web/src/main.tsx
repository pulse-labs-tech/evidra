import { createLocalRepository, createSampleAskService } from '@evidra/core';
import { createWorkspaceRouter, downloadFile, WorkspaceApp } from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// The web app is the demo: the sample workspace, with capture and AI simulated.
const repository = createLocalRepository({ storage: localStorage, seed: 'sample' });
const router = createWorkspaceRouter({
  services: {
    repository,
    ask: createSampleAskService(repository),
    platform: { kind: 'web', demo: true, saveFile: downloadFile },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceApp router={router} />
  </StrictMode>,
);
