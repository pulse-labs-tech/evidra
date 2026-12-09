// Capture lifecycle as a state machine:
//
//   idle ──START(record|join|link)──▶ recording.running ⇄ recording.paused
//     │                                   │ END
//     └──START(upload)──────────────▶ processing ──DONE──▶ ready
//                                         │ FAILED, CANCEL  ▲
//                                         ▼                 │
//                                       failed ──RETRY──────┘ (via processing)
//
// The elapsed clock, the host's audio recorder and processing are invoked
// actors, so each stops exactly when its state is left. Hosts plug in their
// own recorder and `processMeeting` (the desktop app records audio and
// transcribes it on device); without them nothing can be captured.

import { getMessages } from '@evidra/i18n';
import { assign, fromCallback, setup } from 'xstate';
import { captureMessages } from '../messages/capture';

export type CaptureMethod = 'record' | 'join' | 'upload' | 'link';

export type ProcessResult = {
  meetingId: string;
  /** on-device timing, shown after processing */
  timing?: { audioSeconds: number; processingSeconds: number };
};

/** Reports progress 0–100, then exactly one of onDone / onError; returns a cleanup that stops the work. */
export type ProcessMeeting = (input: {
  title: string;
  method: CaptureMethod;
  /** the chosen file, for 'upload' */
  file: Blob | null;
  onProgress: (percent: number) => void;
  onDone: (result: ProcessResult) => void;
  onError: (message: string) => void;
}) => () => void;

export type RecordOptions = {
  /** record what the computer plays (the other participants) next to the microphone */
  systemAudio: boolean;
};

/** Real audio capture, supplied by hosts that have it (desktop). */
export type CaptureRecorder = {
  /**
   * Whether this method captures real audio here (recording it, or reading
   * the uploaded file).
   */
  records(method: CaptureMethod): boolean;
  /** whether system audio can be recorded next to the microphone */
  systemAudio: boolean;
  /** Starts capturing; rejects with a user-facing message (e.g. microphone blocked). */
  start(method: CaptureMethod, options: RecordOptions): Promise<void>;
  pause(): void;
  resume(): void;
  /** Ends capture and keeps the take for processMeeting. */
  stop(): void;
  /** Drops the kept take (a failed capture the user dismissed). */
  discard(): void;
  /** Input level 0–1 right now; read it in an animation frame, never in render state. */
  level?(): number;
};

/** What happened while recording, written to the meeting's activity once it exists. */
export type CaptureMoment = {
  kind: 'started' | 'paused' | 'resumed' | 'bookmark' | 'note' | 'stopped';
  /** seconds recorded when it happened */
  seconds: number;
  /** when it happened (ISO) */
  at: string;
};

/** Hosts without capture (the web app): nothing is processed, and it says why. */
export const unavailableProcessing: ProcessMeeting = ({ onError }) => {
  onError(getMessages(captureMessages).unavailable);
  return () => {};
};

/** The reason shown when the user stops processing, in the language in use now. */
export const cancelled = () => getMessages(captureMessages).cancelled;

const START_CAPTURE = [
  { guard: 'isUpload', target: 'processing', actions: 'begin' },
  { target: 'recording', actions: 'begin' },
] as const;

type Context = {
  title: string;
  method: CaptureMethod;
  file: Blob | null;
  systemAudio: boolean;
  elapsed: number;
  progress: number;
  result: ProcessResult | null;
  error: string | null;
  /** a failed recording cannot be retried; a failed processing can */
  failedWhile: 'recording' | 'processing' | null;
  moments: CaptureMoment[];
};
type Events =
  | {
      type: 'START';
      title: string;
      method: CaptureMethod;
      /** the file to transcribe, for 'upload' */
      file?: Blob | null;
      /** default true: microphone and system audio where the recorder can */
      systemAudio?: boolean;
    }
  | { type: 'RENAME'; title: string }
  /** a bookmark or a note taken while recording, for the activity log */
  | { type: 'MARK'; kind: 'bookmark' | 'note' }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'END' }
  | { type: 'TICK' }
  | { type: 'PROGRESS'; percent: number }
  | { type: 'DONE'; result: ProcessResult }
  | { type: 'FAILED'; message: string }
  | { type: 'RETRY' }
  /** stop processing; the recording or upload is kept, so it can be tried again */
  | { type: 'CANCEL' }
  | { type: 'DISMISS' };

export const createCaptureMachine = (
  processMeeting: ProcessMeeting = unavailableProcessing,
  recorder?: CaptureRecorder,
) =>
  setup({
    types: { context: {} as Context, events: {} as Events },
    actors: {
      clock: fromCallback(({ sendBack }) => {
        const timer = setInterval(() => sendBack({ type: 'TICK' }), 1000);
        return () => clearInterval(timer);
      }),
      recorder: fromCallback<Events, { method: CaptureMethod } & RecordOptions>(
        ({ sendBack, input: { method, ...options } }) => {
          if (!recorder?.records(method)) return;
          recorder.start(method, options).catch((error: unknown) =>
            sendBack({
              type: 'FAILED',
              message:
                error instanceof Error ? error.message : getMessages(captureMessages).couldNotStart,
            }),
          );
          return () => recorder.stop();
        },
      ),
      processor: fromCallback<Events, { title: string; method: CaptureMethod; file: Blob | null }>(
        ({ sendBack, input }) =>
          processMeeting({
            ...input,
            onProgress: (percent) => sendBack({ type: 'PROGRESS', percent }),
            onDone: (result) => sendBack({ type: 'DONE', result }),
            onError: (message) => sendBack({ type: 'FAILED', message }),
          }),
      ),
    },
    guards: {
      isUpload: ({ event }) => event.type === 'START' && event.method === 'upload',
      canRetry: ({ context }) => context.failedWhile === 'processing',
    },
    actions: {
      begin: assign(({ event }) =>
        event.type === 'START'
          ? {
              title: event.title.trim(),
              method: event.method,
              file: event.file ?? null,
              systemAudio: event.systemAudio ?? true,
              elapsed: 0,
              progress: 0,
              result: null,
              error: null,
              failedWhile: null,
              moments:
                event.method === 'upload'
                  ? []
                  : [{ kind: 'started' as const, seconds: 0, at: new Date().toISOString() }],
            }
          : {},
      ),
      remember: assign({
        moments: ({ context }, kind: CaptureMoment['kind']) => [
          ...context.moments,
          { kind, seconds: context.elapsed, at: new Date().toISOString() },
        ],
      }),
      pauseRecorder: ({ context }) => {
        if (recorder?.records(context.method)) recorder.pause();
      },
      resumeRecorder: ({ context }) => {
        if (recorder?.records(context.method)) recorder.resume();
      },
      discardTake: ({ context }) => {
        if (recorder?.records(context.method)) recorder.discard();
      },
    },
  }).createMachine({
    id: 'capture',
    initial: 'idle',
    context: {
      title: '',
      method: 'record',
      file: null,
      systemAudio: true,
      elapsed: 0,
      progress: 0,
      result: null,
      error: null,
      failedWhile: null,
      moments: [],
    },
    states: {
      idle: { on: { START: START_CAPTURE } },
      recording: {
        initial: 'running',
        invoke: {
          src: 'recorder',
          input: ({ context }) => ({ method: context.method, systemAudio: context.systemAudio }),
        },
        states: {
          running: {
            invoke: { src: 'clock' },
            on: {
              TICK: { actions: assign({ elapsed: ({ context }) => context.elapsed + 1 }) },
              PAUSE: { target: 'paused', actions: { type: 'remember', params: 'paused' } },
            },
          },
          paused: {
            entry: 'pauseRecorder',
            exit: 'resumeRecorder',
            on: {
              RESUME: { target: 'running', actions: { type: 'remember', params: 'resumed' } },
            },
          },
        },
        on: {
          // the title can change while recording; it names the meeting made on END
          RENAME: { actions: assign({ title: ({ event }) => event.title.slice(0, 200) }) },
          MARK: { actions: { type: 'remember', params: ({ event }) => event.kind } },
          END: { target: 'processing', actions: { type: 'remember', params: 'stopped' } },
          FAILED: {
            target: 'failed',
            actions: assign({
              error: ({ event }) => event.message,
              failedWhile: 'recording',
            }),
          },
        },
      },
      processing: {
        entry: assign({ progress: 0, error: null, failedWhile: null }),
        invoke: {
          src: 'processor',
          input: ({ context }) => ({
            title: context.title,
            method: context.method,
            file: context.file,
          }),
        },
        on: {
          PROGRESS: { actions: assign({ progress: ({ event }) => event.percent }) },
          DONE: {
            target: 'ready',
            actions: assign({ progress: 100, result: ({ event }) => event.result }),
          },
          FAILED: {
            target: 'failed',
            actions: assign({
              error: ({ event }) => event.message,
              failedWhile: 'processing',
            }),
          },
          // leaving the state stops the processor (its cleanup cancels the transcription)
          CANCEL: {
            target: 'failed',
            actions: assign({ error: cancelled, failedWhile: 'processing' }),
          },
        },
      },
      ready: { on: { DISMISS: 'idle', START: START_CAPTURE } },
      failed: {
        on: {
          RETRY: { guard: 'canRetry', target: 'processing' },
          DISMISS: { target: 'idle', actions: 'discardTake' },
          START: START_CAPTURE,
        },
      },
    },
  });

export type CaptureMachine = ReturnType<typeof createCaptureMachine>;
