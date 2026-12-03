// Capture lifecycle as a state machine:
//
//   idle ──START(record|join|link)──▶ recording.running ⇄ recording.paused
//     │                                   │ END
//     └──START(upload)──────────────▶ processing ──DONE──▶ ready
//                                         │ FAILED          ▲
//                                         ▼                 │
//                                       failed ──RETRY──────┘ (via processing)
//
// The elapsed clock, the host's audio recorder and processing are invoked
// actors, so each stops exactly when its state is left. Hosts plug in their
// own recorder and `processMeeting` (the desktop app records audio and
// transcribes it on device); without them the session is simulated.

import { assign, fromCallback, setup } from 'xstate';

export type CaptureMethod = 'record' | 'join' | 'upload' | 'link';

export type ProcessResult = {
  meetingId: string;
  /** true when nothing was transcribed and the meeting shown is sample data */
  sample: boolean;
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
   * the uploaded file); other methods stay simulated.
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

/** Ten steps of 10% every 700 ms, ending on the sample meeting. */
export const simulatedProcessing: ProcessMeeting = ({ onProgress, onDone }) => {
  let percent = 0;
  const timer = setInterval(() => {
    percent = Math.min(100, percent + 10);
    onProgress(percent);
    if (percent === 100) {
      clearInterval(timer);
      onDone({ meetingId: 'product', sample: true });
    }
  }, 700);
  return () => clearInterval(timer);
};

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
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'END' }
  | { type: 'TICK' }
  | { type: 'PROGRESS'; percent: number }
  | { type: 'DONE'; result: ProcessResult }
  | { type: 'FAILED'; message: string }
  | { type: 'RETRY' }
  | { type: 'DISMISS' };

export const createCaptureMachine = (
  processMeeting: ProcessMeeting = simulatedProcessing,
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
              message: error instanceof Error ? error.message : 'Recording could not start',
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
            }
          : {},
      ),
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
              PAUSE: 'paused',
            },
          },
          paused: {
            entry: 'pauseRecorder',
            exit: 'resumeRecorder',
            on: { RESUME: 'running' },
          },
        },
        on: {
          END: 'processing',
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
