// Electron main process: one hardened window, the app:// protocol, and the
// IPC handlers behind window.evidra.

import {
  app,
  BrowserWindow,
  desktopCapturer,
  dialog,
  ipcMain,
  Menu,
  nativeTheme,
  net,
  safeStorage,
  session,
  shell,
} from 'electron';
import { readdirSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { cpus as osCpus, release, userInfo } from 'node:os';
import { join } from 'node:path';
import { SubLanguageSchema, TranscriptLanguageSchema } from '@evidra/core';
import {
  ADDON_FILE,
  classifyDownloadError,
  createModelStore,
  LEGACY_MODEL_FILES,
  SPEECH_MODELS,
  WHISPER_TURBO_VI,
} from '@evidra/stt';
import { z } from 'zod';
import {
  ENCRYPTION_ARG,
  IPC,
  MAX_CHUNK_SAMPLES,
  MAX_PEAK_BARS,
  type ModelDownloadResult,
  type ModelStatus,
  type StorageEncryption,
  type TranscribeOutcome,
  type TranscribeProgress,
  LANGUAGES_ARG,
  USER_ARG,
} from '../shared/api';
import { APP_ORIGIN, registerAppScheme, serveRecordings, serveRenderer } from './protocol';
import { parseMeetingLink } from './meeting-link';
import { createRecordingStore, type RecordingStore } from './recordings';
import { loadStorageKey } from './storage-key';
import { resetLockedStorage } from './storage-reset';
import { runEngineCheck } from './engine-check';
import { linuxAvailableMemory, linuxMemorySummary, linuxMissingCpuFlags } from './linux-system';
import { createTranscriptionService } from './transcription';
import { TranscribeError, toTranscribeFailure } from './transcribe-error';
import { createWorkspaceFile, STORAGE_KEY_PATTERN, type WorkspaceFile } from './workspace-file';

const DEV_URL = process.env['ELECTRON_RENDERER_URL'];
const appUrl = DEV_URL ?? `${APP_ORIGIN}/`;

registerAppScheme();

// a second launch hands its arguments to the first (second-instance) and starts nothing itself
// (`--engine-check` runs beside an open app: it opens no window and keeps no data)
const engineCheck = process.argv.find(
  (a) => a === '--engine-check' || a.startsWith('--engine-check='),
);
const primary = engineCheck ? true : app.requestSingleInstanceLock();
if (!primary) app.quit();
// evidra:// links (from the browser extension) open this app
if (!app.isDefaultProtocolClient('evidra')) app.setAsDefaultProtocolClient('evidra');
// matches the installer's shortcuts (electron-builder appId), so the taskbar groups one app
if (process.platform === 'win32') app.setAppUserModelId('tech.pulselabs.evidra');
// the installed app has no Electron menu (reload, DevTools); macOS keeps its app menu
if (app.isPackaged && process.platform !== 'darwin') Menu.setApplicationMenu(null);

let window: BrowserWindow | null = null;
// decided once at start (storage-key.ts); the renderer shows it in Settings
let encryption: StorageEncryption = { state: 'unavailable' };
// the extension's link the app was started with, until the renderer takes it
let pendingLink = parseMeetingLink(process.argv);

/** Hands a meeting link to the open window, or keeps it for the one still loading. */
function deliverMeetingLink(link: ReturnType<typeof parseMeetingLink>) {
  if (!link) return;
  if (window && !window.webContents.isLoading()) window.webContents.send(IPC.meetingLink, link);
  else pendingLink = link;
}

const SaveFileRequest = z.object({
  name: z.string().min(1).max(200),
  content: z.string().max(20_000_000),
});
const RecordingId = z.uuid();
const TranscribeRequestPayload = z.object({
  recordingId: RecordingId,
  language: TranscriptLanguageSchema,
  subLanguage: SubLanguageSchema,
});
const CaptureChunk = z.object({
  recordingId: RecordingId,
  samples: z.instanceof(Float32Array).refine((s) => s.length > 0 && s.length <= MAX_CHUNK_SAMPLES),
});
const StorageSet = z.object({
  key: z.string().regex(STORAGE_KEY_PATTERN),
  value: z.string().max(500_000_000),
});
const PeaksRequest = z.object({
  recordingId: RecordingId,
  bars: z.number().int().min(1).max(MAX_PEAK_BARS),
});

/** The OS account name; the renderer's profile starts with it. */
const accountName = () => {
  try {
    return userInfo().username;
  } catch {
    return '';
  }
};

// Windows can capture what the speakers play (loopback) next to the mic.
const SYSTEM_AUDIO = process.platform === 'win32';

// The whisper.cpp addon: built by `pnpm --filter @evidra/stt build:native`,
// shipped next to the app (it cannot load from inside the asar archive).
const addonPath = app.isPackaged
  ? join(process.resourcesPath, 'native', ADDON_FILE)
  : join(app.getAppPath(), '../../packages/stt/native/build/Release', ADDON_FILE);

function createWindow() {
  window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 380,
    minHeight: 600,
    show: false,
    title: 'Evidra',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#000000' : '#f6f6f3',
    // the installed app carries its icon in the executable; a dev run needs it here
    icon: app.isPackaged ? undefined : join(app.getAppPath(), 'build/icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: true,
      additionalArguments: [
        `${USER_ARG}${accountName()}`,
        `${LANGUAGES_ARG}${JSON.stringify(app.getPreferredSystemLanguages())}`,
        `${ENCRYPTION_ARG}${JSON.stringify(encryption)}`,
      ],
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
const trusted = (event: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent) =>
  event.senderFrame?.url.startsWith(appUrl) ?? false;

/** getDisplayMedia from our renderer gets the screen's audio (loopback); the video is dropped there. */
function allowSystemAudio() {
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    if (!SYSTEM_AUDIO || !request.frame?.url.startsWith(appUrl)) return callback({});
    void desktopCapturer
      .getSources({ types: ['screen'] })
      .then(([screen]) => callback(screen ? { video: screen, audio: 'loopback' } : {}))
      .catch(() => callback({}));
  });
}

// Chromium's network stack, not Node's fetch: it follows the system proxy and the system
// certificate store (Node's has its own CA list and ignores both), which is what a Linux desktop
// behind a proxy or a private CA needs.
const chromiumFetch: typeof fetch = (input, init) =>
  net.fetch(typeof input === 'string' ? input : input instanceof URL ? input.href : input, init);

function registerIpc(recordings: RecordingStore, workspace: WorkspaceFile) {
  const modelsDir = join(app.getPath('userData'), 'models');
  const models = createModelStore(modelsDir, chromiumFetch);
  const transcription = createTranscriptionService({
    workerPath: join(__dirname, 'stt-worker.js'),
    addonPath,
    missingCpuFlags: linuxMissingCpuFlags,
    availableMemory: linuxAvailableMemory,
    describeSystem: linuxMemorySummary,
  });
  app.on('will-quit', () => transcription.dispose());

  // the speech models download and report as one "speech model"
  const totalBytes = SPEECH_MODELS.reduce((n, m) => n + m.bytes, 0);
  let legacyRemoved = false;
  const publicStatus = async (): Promise<ModelStatus> => {
    const states = await Promise.all(SPEECH_MODELS.map((m) => models.status(m)));
    if (states.every((s) => s.state === 'ready')) {
      // the earlier engines' files (up to ~1.6 GB) are of no use once the new model is here
      if (!legacyRemoved) {
        legacyRemoved = true;
        for (const file of LEGACY_MODEL_FILES) {
          rm(join(modelsDir, file), { force: true }).catch((error: unknown) =>
            console.warn('[stt] could not remove', file, error),
          );
        }
      }
      return { state: 'ready' };
    }
    const bytes = states.reduce(
      (n, s, i) =>
        n + (s.state === 'ready' ? SPEECH_MODELS[i]!.bytes : s.state === 'partial' ? s.bytes : 0),
      0,
    );
    return bytes ? { state: 'partial', bytes, total: totalBytes } : { state: 'missing' };
  };

  // synchronous: the repository reads the workspace once, before the first screen
  ipcMain.on(IPC.storageGet, (event, key: unknown) => {
    const valid = trusted(event) && typeof key === 'string' && STORAGE_KEY_PATTERN.test(key);
    event.returnValue = valid ? workspace.read(key) : null;
  });

  ipcMain.on(IPC.storageSet, (event, payload: unknown) => {
    if (!trusted(event)) return;
    const request = StorageSet.safeParse(payload);
    if (request.success) workspace.write(request.data.key, request.data.value);
  });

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

  // a click on a notification: no payload, and only our own window is raised
  ipcMain.on(IPC.focusWindow, (event) => {
    if (!trusted(event)) return;
    const owner = BrowserWindow.fromWebContents(event.sender);
    if (!owner) return;
    if (owner.isMinimized()) owner.restore();
    owner.show();
    owner.focus();
  });

  ipcMain.handle(IPC.modelStatus, (event) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    return publicStatus();
  });

  let downloading: Promise<ModelDownloadResult> | null = null;
  ipcMain.handle(IPC.modelDownload, (event) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    const downloadAll = async () => {
      let before = 0;
      for (const model of SPEECH_MODELS) {
        await models.download(model, {
          onProgress: ({ received }) => {
            if (!event.sender.isDestroyed()) {
              event.sender.send(IPC.modelProgress, before + received, totalBytes);
            }
          },
        });
        before += model.bytes;
      }
    };
    downloading ??= downloadAll()
      .then(publicStatus, (error: unknown): ModelDownloadResult => {
        // the reason is in the error's causes; Electron would only carry its message
        const { kind, detail } = classifyDownloadError(error);
        console.error('[stt] model download failed:', kind, detail);
        return { state: 'failed', reason: kind, detail };
      })
      .finally(() => {
        downloading = null;
      });
    return downloading;
  });

  ipcMain.handle(IPC.captureStart, (event) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    return recordings.start();
  });

  ipcMain.on(IPC.captureChunk, (event, payload: unknown) => {
    if (!trusted(event)) return;
    const chunk = CaptureChunk.safeParse(payload);
    if (chunk.success) recordings.append(chunk.data.recordingId, chunk.data.samples);
  });

  ipcMain.handle(IPC.captureFinish, (event, payload: unknown) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    return recordings.finish(RecordingId.parse(payload));
  });

  ipcMain.handle(IPC.captureDiscard, (event, payload: unknown) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    return recordings.discard(RecordingId.parse(payload));
  });

  // one controller per transcription, by recording: cancelling one never touches another job
  const jobs = new Map<string, AbortController>();
  ipcMain.handle(IPC.transcribe, async (event, payload: unknown): Promise<TranscribeOutcome> => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    const { recordingId, language, subLanguage } = TranscribeRequestPayload.parse(payload);
    if (jobs.has(recordingId)) {
      return {
        state: 'failed',
        code: 'failed',
        detail: 'This recording is already being transcribed.',
      };
    }
    const controller = new AbortController();
    jobs.set(recordingId, controller);
    try {
      if (!recordings.has(recordingId)) throw new TranscribeError('recording-missing');
      const model = await models.status(WHISPER_TURBO_VI);
      if (model.state !== 'ready') throw new TranscribeError('model-missing');
      const { seconds } = await recordings.finish(recordingId);
      const input = await recordings.transcriptionInput(recordingId);
      if (controller.signal.aborted) throw new TranscribeError('cancelled');
      const result = await transcription.transcribe(
        {
          pcmPath: input.path,
          fileKey: input.fileKey,
          modelPath: model.path,
          language,
          subLanguage,
          onProgress: (progress: TranscribeProgress) => {
            if (!event.sender.isDestroyed()) {
              event.sender.send(IPC.transcribeProgress, recordingId, progress);
            }
          },
        },
        seconds,
        controller.signal,
      );
      return { state: 'done', ...result };
    } catch (error) {
      const failure = toTranscribeFailure(error);
      if (failure.code !== 'cancelled') console.error('[stt] transcription failed:', failure);
      return { state: 'failed', ...failure };
    } finally {
      if (jobs.get(recordingId) === controller) jobs.delete(recordingId);
    }
  });

  ipcMain.handle(IPC.transcribeCancel, (event, payload: unknown) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    jobs.get(RecordingId.parse(payload))?.abort();
  });

  ipcMain.handle(IPC.recordingPeaks, (event, payload: unknown) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    const { recordingId, bars } = PeaksRequest.parse(payload);
    return recordings.peaks(recordingId, bars);
  });

  ipcMain.handle(IPC.recordingDelete, (event, payload: unknown) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    const recordingId = RecordingId.parse(payload);
    jobs.get(recordingId)?.abort();
    return recordings.discard(recordingId);
  });

  ipcMain.handle(IPC.meetingLinkTake, (event) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    const link = pendingLink;
    pendingLink = null;
    return link;
  });

  ipcMain.handle(IPC.recordingsClear, async (event) => {
    if (!trusted(event)) throw new Error('Untrusted sender');
    for (const job of jobs.values()) job.abort();
    await recordings.clear();
    if (encryption.state === 'locked') {
      // the key cannot be opened, so what it protected is gone for good: remove it with the key
      // and restart, which makes a new one. Without this the app stays locked for ever.
      const userData = app.getPath('userData');
      await resetLockedStorage({
        keyFile: join(userData, 'storage-key.json'),
        workspaceDir: join(userData, 'workspace'),
      });
      console.warn('[storage] locked storage deleted at the user request; restarting');
      app.relaunch();
      app.exit(0);
    }
  });
}

// macOS delivers evidra:// links as an event rather than an argument
app.on('open-url', (event, url) => {
  event.preventDefault();
  deliverMeetingLink(parseMeetingLink([url]));
});

app.on('second-instance', (_event, argv) => {
  deliverMeetingLink(parseMeetingLink(argv));
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

/** Whether a folder holds a file ending in `suffix`. */
const holds = (directory: string, suffix: string) => {
  try {
    return readdirSync(directory).some((name) => name.endsWith(suffix));
  } catch {
    return false;
  }
};

if (engineCheck) {
  void app.whenReady().then(async () => {
    const userData = app.getPath('userData');
    const modelPath = engineCheck.includes('=')
      ? engineCheck.slice(engineCheck.indexOf('=') + 1)
      : join(userData, 'models', WHISPER_TURBO_VI.file);
    const lines: string[] = [];
    const service = createTranscriptionService({
      workerPath: join(__dirname, 'stt-worker.js'),
      addonPath,
      missingCpuFlags: linuxMissingCpuFlags,
      availableMemory: linuxAvailableMemory,
      describeSystem: linuxMemorySummary,
    });
    const code = await runEngineCheck({
      service,
      modelPath,
      log: (line) => {
        lines.push(line);
        process.stdout.write(`${line}\n`);
      },
      describe: () => {
        const cpus = osCpus();
        const missing = linuxMissingCpuFlags();
        return [
          `Evidra ${app.getVersion()} · Electron ${process.versions.electron} · ${process.platform} ${process.arch} ${release()}`,
          `CPU: ${cpus[0]?.model ?? 'unknown'} × ${cpus.length}`,
          ...(linuxMemorySummary() ? [`memory: ${linuxMemorySummary()}`] : []),
          ...(missing.length ? [`CPU lacks: ${missing.join(', ')}`] : []),
        ];
      },
    });
    service.dispose();
    // for a system with no terminal to read the output from
    await writeFile(join(userData, 'engine-check.txt'), `${lines.join('\n')}\n`).catch(() => {});
    app.exit(code);
  });
} else if (primary)
  void app.whenReady().then(async () => {
    if (!DEV_URL) serveRenderer(join(__dirname, '../renderer'));
    const userData = app.getPath('userData');
    const workspaceDir = join(userData, 'workspace');
    const recordingsDir = join(userData, 'recordings');
    // encryption at rest: AES-256-GCM, the key wrapped by DPAPI / the Keychain / the keyring
    const storageKey = await loadStorageKey({
      file: join(userData, 'storage-key.json'),
      wrapper: safeStorage,
      platform: process.platform,
      hasEncryptedData: () => holds(workspaceDir, '.json.enc') || holds(recordingsDir, '.f32.enc'),
    });
    encryption = storageKey.encryption;
    const keys = storageKey.keys;
    const mode = encryption.state === 'locked' ? 'locked' : 'plain';
    const recordings = createRecordingStore(
      recordingsDir,
      keys ? { mode: 'encrypted', audioKey: keys.audio } : { mode },
    );
    serveRecordings(recordings);
    const workspace = createWorkspaceFile(
      workspaceDir,
      keys ? { mode: 'encrypted', key: keys.document } : { mode },
      (error) => console.error('[workspace]', error),
    );
    // the workspace is small and read before the first screen: encrypted before the window opens
    const migrated = await workspace.migrate();
    if (migrated.length) console.info(`[workspace] encrypted ${migrated.join(', ')}`);
    // the last change of the session is on disk before the app exits
    app.on('will-quit', (event) => {
      if (workspace.idle()) return;
      event.preventDefault();
      void workspace.flush().finally(() => app.quit());
    });
    registerIpc(recordings, workspace);
    allowSystemAudio();
    createWindow();
    // recordings can be large: encrypted in the background, each playable throughout
    void recordings
      .migrate((id, error) => console.error(`[recordings] ${id} stays unencrypted for now`, error))
      .then((ids) => {
        if (ids.length) console.info(`[recordings] encrypted ${ids.length} recording(s)`);
      });
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
