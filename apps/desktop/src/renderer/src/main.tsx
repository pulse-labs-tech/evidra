import { createLocalRepository, createSampleAskService } from '@evidra/core';
import { createWorkspaceRouter, WorkspaceApp } from '@evidra/workspace';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const repository = createLocalRepository({ storage: localStorage });
const router = createWorkspaceRouter({
  services: {
    repository,
    ask: createSampleAskService(() => repository.listSegments('product')),
    platform: {
      kind: 'desktop',
      saveFile: (name, content) => window.evidra.saveFile(name, content),
      speechModel: window.evidra.speechModel,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WorkspaceApp router={router} />
  </StrictMode>,
);
