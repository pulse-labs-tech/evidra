// Electron main process: one hardened window, the app:// protocol, and the
// IPC handlers behind window.evidra.

import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell } from 'electron';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createModelStore, PHOWHISPER_MEDIUM } from '@evidra/stt';
import { z } from 'zod';
import { IPC, type ModelStatus } from '../shared/api';
import { APP_ORIGIN, registerAppScheme, serveRenderer } from './protocol';

const DEV_URL = process.env['ELECTRON_RENDERER_URL'];
const appUrl = DEV_URL ?? `${APP_ORIGIN}/`;

registerAppScheme();

if (!app.requestSingleInstanceLock()) app.quit();
// evidra:// links (from the browser extension) open this app
if (!app.isDefaultProtocolClient('evidra')) app.setAsDefaultProtocolClient('evidra');

let window: BrowserWindow | null = null;

const SaveFileRequest = z.object({
  name: z.string().min(1).max(200),
  content: z.string().max(20_000_000),
});

function createWindow() {
  window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 380,
    minHeight: 600,
    show: false,
    title: 'Evidra',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#020617' : '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: true,
    },
  });
  window.once('ready-to-show', () => window?.show());

  // links leave the app for the system browser; the app never navigates away
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(appUrl)) event.preventDefault();
  });

  void window.loadURL(appUrl);
}

/** Only our own renderer may call the main process. */
const trusted = (event: Electron.IpcMainInvokeEvent) =>
  event.senderFrame?.url.startsWith(appUrl) ?? false;

function registerIpc() {
  const models = createModelStore(join(app.getPath('userData'), 'models'));
  const publicStatus = async (): Promise<ModelStatus> => {
    const s = await models.status(PHOWHISPER_MEDIUM);
    return s.state === 'ready' ? { state: 'ready' } : s;
  };

  ipcMain.handle(IPC.saveFile, async (event, payload: unknown) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    const { name, content } = SaveFileRequest.parse(payload);
    const owner = BrowserWindow.fromWebContents(event.sender);
    const options = {
      defaultPath: join(app.getPath('documents'), name),
      filters: [{ name: 'Markdown', extensions: ['md'] }],
    };
    const result = owner
      ? await dialog.showSaveDialog(owner, options)
      : await dialog.showSaveDialog(options);
    if (result.canceled || !result.filePath) return 'cancelled';
    await writeFile(result.filePath, content, 'utf8');
    return 'saved';
  });

  ipcMain.handle(IPC.modelStatus, (event) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    return publicStatus();
  });

  let downloading: Promise<ModelStatus> | null = null;
  ipcMain.handle(IPC.modelDownload, (event) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    downloading ??= models
      .download(PHOWHISPER_MEDIUM, {
        onProgress: ({ received, total }) => {
          if (!event.sender.isDestroyed()) event.sender.send(IPC.modelProgress, received, total);
        },
      })
      .then(publicStatus)
      .finally(() => {
        downloading = null;
      });
    return downloading;
  });
}

app.on('second-instance', () => {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

void app.whenReady().then(() => {
  if (!DEV_URL) serveRenderer(join(__dirname, '../renderer'));
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
