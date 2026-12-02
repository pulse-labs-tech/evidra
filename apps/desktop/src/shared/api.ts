// The contract between the sandboxed renderer and the main process. The
// preload exposes exactly this object as `window.evidra`; main validates every
// payload it receives. Dependency-free: the sandboxed preload bundles it.

export const IPC = {
  saveFile: 'file:save',
  modelStatus: 'stt:model-status',
  modelDownload: 'stt:model-download',
  modelProgress: 'stt:model-progress',
} as const;

export type ModelStatus =
  | { state: 'missing' }
  | { state: 'partial'; bytes: number; total: number }
  | { state: 'ready' };

export type DesktopApi = {
  platform: NodeJS.Platform;
  saveFile(name: string, content: string): Promise<'saved' | 'cancelled'>;
  speechModel: {
    name: string;
    bytes: number;
    status(): Promise<ModelStatus>;
    download(onProgress: (received: number, total: number) => void): Promise<ModelStatus>;
  };
};
