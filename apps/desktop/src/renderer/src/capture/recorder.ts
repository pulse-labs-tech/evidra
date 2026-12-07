// Records the microphone (plus system audio on Windows, through Electron's
// loopback) as 16 kHz mono float32 and streams it to main, which writes it to
// disk. Uploaded files take the same path: decoded here, downmixed to mono,
// written to disk as a recording. Implements the workspace's CaptureRecorder.
//
// Every call is chained on the session promise, so pause / stop that arrive
// while the microphone prompt is still open apply once capture has started.

import { getMessages } from '@evidra/i18n';
import type { CaptureMethod, CaptureRecorder } from '@evidra/workspace';
import { CAPTURE_SAMPLE_RATE, type DesktopApi, MAX_CHUNK_SAMPLES } from '../../../shared/api';
import { desktopMessages } from '../messages';
import workletUrl from './pcm-tap.worklet.ts?worker&url';

export type Take = { recordingId: string; startedAt: Date; seconds: number };

/** The whole file is read into memory to decode it. */
const MAX_UPLOAD_BYTES = 1024 ** 3;
/** Same cap as a recording (main stops writing there). */
const MAX_UPLOAD_SECONDS = 4 * 60 * 60;

type Session = {
  recordingId: string;
  startedAt: Date;
  context: AudioContext;
  tap: AudioWorkletNode;
  streams: MediaStream[];
};

/** Record and Join capture this device's audio and uploads are read here; a meeting link alone cannot be captured. */
const RECORDED: ReadonlySet<CaptureMethod> = new Set(['record', 'join', 'upload']);

/**
 * Decodes any audio or video file Chromium can play (MP3, M4A/AAC, WAV, FLAC,
 * OGG/Opus, MP4, WebM). decodeAudioData resamples to its context's rate, so
 * the result is already 16 kHz — what whisper.cpp expects.
 */
async function decodeFile(file: Blob): Promise<AudioBuffer> {
  const t = getMessages(desktopMessages).file;
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(t.tooLarge);
  const bytes = await file.arrayBuffer();
  let audio: AudioBuffer;
  try {
    audio = await new OfflineAudioContext(1, 1, CAPTURE_SAMPLE_RATE).decodeAudioData(bytes);
  } catch {
    throw new Error(t.unreadable);
  }
  if (!audio.length) throw new Error(t.noAudio);
  if (audio.duration > MAX_UPLOAD_SECONDS) throw new Error(t.tooLong);
  return audio;
}

/** Writes the decoded audio as a recording, downmixed to mono (the average of all channels). */
async function writeRecording(api: DesktopApi['capture'], audio: AudioBuffer) {
  const recordingId = await api.start();
  try {
    const channels = Array.from({ length: audio.numberOfChannels }, (_, c) =>
      audio.getChannelData(c),
    );
    for (let offset = 0; offset < audio.length; offset += MAX_CHUNK_SAMPLES) {
      const mono = new Float32Array(Math.min(MAX_CHUNK_SAMPLES, audio.length - offset));
      for (let i = 0; i < mono.length; i++) {
        let sum = 0;
        for (const channel of channels) sum += channel[offset + i]!;
        mono[i] = sum / channels.length;
      }
      api.append(recordingId, mono);
    }
    const { seconds } = await api.finish(recordingId);
    return { recordingId, seconds };
  } catch (error) {
    void api.discard(recordingId).catch(() => {});
    throw error;
  }
}

function microphoneError(error: unknown) {
  const t = getMessages(desktopMessages).microphone;
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return new Error(t.blocked);
  if (name === 'NotFoundError') return new Error(t.notFound);
  if (name === 'NotReadableError') return new Error(t.inUse);
  return error instanceof Error ? error : new Error(t.failed);
}

export function createDesktopRecorder(api: DesktopApi['capture']) {
  let session: Promise<Session | null> = Promise.resolve(null);
  let take: Promise<Take | null> = Promise.resolve(null);
  /** the file the current take was read from, so a retry does not decode it again */
  let importedFrom: Blob | null = null;
  let level = 0;

  async function open(withSystemAudio: boolean): Promise<Session> {
    // ask for system audio first: getDisplayMedia needs the click's user activation
    const system = withSystemAudio
      ? navigator.mediaDevices
          .getDisplayMedia({ video: true, audio: true })
          .then((display) => {
            for (const track of display.getVideoTracks()) {
              track.stop();
              display.removeTrack(track);
            }
            return display.getAudioTracks().length ? display : null;
          })
          .catch(() => null) // no loopback: record the microphone alone
      : Promise.resolve(null);
    const mic = navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: false,
        autoGainControl: true,
      },
    });
    const streams = await Promise.all([
      mic.catch((e: unknown) => Promise.reject(microphoneError(e))),
      system,
    ])
      .then(([m, s]) => (s ? [m, s] : [m]))
      .catch(async (error: unknown) => {
        (await system)?.getTracks().forEach((t) => t.stop());
        throw error;
      });

    const recordingId = await api.start();
    const context = new AudioContext({ sampleRate: CAPTURE_SAMPLE_RATE, latencyHint: 'playback' });
    await context.audioWorklet.addModule(workletUrl);
    const tap = new AudioWorkletNode(context, 'pcm-tap', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
    });
    tap.port.onmessage = ({ data }: MessageEvent<Float32Array | number | string>) => {
      if (data instanceof Float32Array) api.append(recordingId, data);
      else if (typeof data === 'number') level = data;
    };
    for (const stream of streams) context.createMediaStreamSource(stream).connect(tap);
    // a silent path to the output keeps the graph pulling the tap
    const silent = context.createGain();
    silent.gain.value = 0;
    tap.connect(silent).connect(context.destination);
    return { recordingId, startedAt: new Date(), context, tap, streams };
  }

  async function close(s: Session): Promise<Take> {
    if (s.context.state === 'suspended') await s.context.resume();
    // the last partial second is still in the worklet
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1000);
      s.tap.port.addEventListener('message', ({ data }: MessageEvent) => {
        if (data === 'flushed') {
          clearTimeout(timer);
          resolve();
        }
      });
      s.tap.port.postMessage('flush');
    });
    for (const stream of s.streams) stream.getTracks().forEach((t) => t.stop());
    await s.context.close();
    level = 0;
    const { seconds } = await api.finish(s.recordingId).catch((error: unknown) => {
      // main could not write it (e.g. the disk is full): drop the broken file
      void api.discard(s.recordingId).catch(() => {});
      throw error;
    });
    return { recordingId: s.recordingId, startedAt: s.startedAt, seconds };
  }

  const discardTake = () => {
    const old = take;
    take = Promise.resolve(null);
    importedFrom = null;
    void old.then((t) => t && api.discard(t.recordingId)).catch(() => {});
  };

  const recorder: CaptureRecorder & {
    /** the finished recording, once stop() has flushed it to disk */
    take(): Promise<Take | null>;
    /** Decodes an uploaded file into a take; the same file again returns the same take. */
    importFile(file: Blob): Promise<Take>;
    /** the take became a meeting: keep its file, forget it here */
    consume(): void;
    /** RMS input level 0–1, for a meter read in an animation frame */
    level(): number;
  } = {
    records: (method) => RECORDED.has(method),
    systemAudio: api.systemAudio,
    start(_method, { systemAudio }) {
      discardTake();
      const opening = open(systemAudio && api.systemAudio);
      session = opening.catch(() => null);
      return opening.then(() => undefined);
    },
    async importFile(file) {
      const current = await take.catch(() => null);
      if (current && importedFrom === file) return current;
      discardTake();
      const { recordingId, seconds } = await writeRecording(api, await decodeFile(file));
      const imported: Take = { recordingId, startedAt: new Date(), seconds };
      take = Promise.resolve(imported);
      importedFrom = file;
      return imported;
    },
    pause() {
      void session.then((s) => s?.context.suspend()).then(() => (level = 0));
    },
    resume() {
      void session.then((s) => s?.context.resume());
    },
    stop() {
      const ending = session;
      session = Promise.resolve(null);
      // a take that could not be saved rejects with the reason, which processing shows
      take = ending.then((s) => (s ? close(s) : null));
      take.catch(() => {});
    },
    discard: discardTake,
    take: () => take,
    consume() {
      take = Promise.resolve(null);
      importedFrom = null;
    },
    level: () => level,
  };
  return recorder;
}

export type DesktopRecorder = ReturnType<typeof createDesktopRecorder>;
