// Runs sandboxed with context isolation: the renderer gets this narrow API
// and nothing else from Node or Electron.

import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { PHOWHISPER_MEDIUM } from '@evidra/stt/models';
import { type DesktopApi, IPC, type ModelStatus } from '../shared/api';

const api: DesktopApi = {
  platform: process.platform,
  saveFile: (name, content) => ipcRenderer.invoke(IPC.saveFile, { name, content }),
  speechModel: {
    name: 'PhoWhisper medium',
    bytes: PHOWHISPER_MEDIUM.bytes,
    status: () => ipcRenderer.invoke(IPC.modelStatus) as Promise<ModelStatus>,
    async download(onProgress) {
      const listener = (_e: IpcRendererEvent, received: number, total: number) =>
        onProgress(received, total);
      ipcRenderer.on(IPC.modelProgress, listener);
      try {
        return (await ipcRenderer.invoke(IPC.modelDownload)) as ModelStatus;
      } finally {
        ipcRenderer.removeListener(IPC.modelProgress, listener);
      }
    },
  },
};

contextBridge.exposeInMainWorld('evidra', api);
