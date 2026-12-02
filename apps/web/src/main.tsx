import { createLocalRepository, createSampleAskService } from '@evidra/core';
import { createWorkspaceRouter, downloadFile, WorkspaceApp } from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const repository = createLocalRepository({ storage: localStorage });
const router = createWorkspaceRouter({
  services: {
    repository,
    ask: createSampleAskService(() => repository.listSegments('product')),
    platform: { kind: 'web', saveFile: downloadFile },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceApp router={router} />
  </StrictMode>,
);
