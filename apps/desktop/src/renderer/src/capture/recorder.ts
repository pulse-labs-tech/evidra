// Records the microphone (plus system audio on Windows, through Electron's
// loopback) as 16 kHz mono float32 and streams it to main, which writes it to
// disk. Implements the workspace's CaptureRecorder.
//
// Every call is chained on the session promise, so pause / stop that arrive
// while the microphone prompt is still open apply once capture has started.

import type { CaptureMethod, CaptureRecorder } from '@evidra/workspace';
import { CAPTURE_SAMPLE_RATE, type DesktopApi } from '../../../shared/api';
import workletUrl from './pcm-tap.worklet.ts?worker&url';

export type Take = { recordingId: string; startedAt: Date; seconds: number };

type Session = {
  recordingId: string;
  startedAt: Date;
  context: AudioContext;
  tap: AudioWorkletNode;
  streams: MediaStream[];
};

/** Record and Join capture this device's audio; upload and link stay simulated. */
const RECORDED: ReadonlySet<CaptureMethod> = new Set(['record', 'join']);

function microphoneError(error: unknown) {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new Error(
      'Microphone access is blocked. Allow Evidra in your system privacy settings, then start again.',
    );
  }
  if (name === 'NotFoundError') return new Error('No microphone was found.');
  if (name === 'NotReadableError') {
    return new Error('The microphone is in use by another app or could not be opened.');
  }
  return error instanceof Error ? error : new Error('Recording could not start.');
}

export function createDesktopRecorder(api: DesktopApi['capture']) {
  let session: Promise<Session | null> = Promise.resolve(null);
  let take: Promise<Take | null> = Promise.resolve(null);
  let level = 0;

  async function open(): Promise<Session> {
    // ask for system audio first: getDisplayMedia needs the click's user activation
    const system = api.systemAudio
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
    const { seconds } = await api.finish(s.recordingId);
    return { recordingId: s.recordingId, startedAt: s.startedAt, seconds };
  }

  const discardTake = () => {
    const old = take;
    take = Promise.resolve(null);
    void old.then((t) => t && api.discard(t.recordingId)).catch(() => {});
  };

  const recorder: CaptureRecorder & {
    /** the finished recording, once stop() has flushed it to disk */
    take(): Promise<Take | null>;
    /** the take became a meeting: keep its file, forget it here */
    consume(): void;
    /** RMS input level 0–1, for a meter read in an animation frame */
    level(): number;
  } = {
    records: (method) => RECORDED.has(method),
    start() {
      discardTake();
      const opening = open();
      session = opening.catch(() => null);
      return opening.then(() => undefined);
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
      take = ending.then((s) => (s ? close(s) : null)).catch(() => null);
    },
    discard: discardTake,
    take: () => take,
    consume() {
      take = Promise.resolve(null);
    },
    level: () => level,
  };
  return recorder;
}

export type DesktopRecorder = ReturnType<typeof createDesktopRecorder>;
