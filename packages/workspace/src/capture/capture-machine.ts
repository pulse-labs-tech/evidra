// Capture lifecycle as a state machine:
//
//   idle ──START(record|join|link)──▶ recording.running ⇄ recording.paused
//     │                                   │ END
//     └──START(upload)──────────────▶ processing ──(progress 100)──▶ ready
//
// The elapsed clock and processing progress are invoked actors, so the timers
// stop exactly when their state is left. Processing is a `processMeeting`
// actor the host can replace (the desktop app plugs in local transcription).

import { assign, fromCallback, setup } from 'xstate';

export type CaptureMethod = 'record' | 'join' | 'upload' | 'link';

/** Reports progress 0–100; returns a cleanup that stops the work. */
export type ProcessMeeting = (input: {
  title: string;
  method: CaptureMethod;
  onProgress: (percent: number) => void;
}) => () => void;

/** Ten steps of 10% every 700 ms: the stand-in until audio capture exists. */
export const simulatedProcessing: ProcessMeeting = ({ onProgress }) => {
  let percent = 0;
  const timer = setInterval(() => {
    percent = Math.min(100, percent + 10);
    onProgress(percent);
    if (percent === 100) clearInterval(timer);
  }, 700);
  return () => clearInterval(timer);
};

type Context = { title: string; method: CaptureMethod; elapsed: number; progress: number };
type Events =
  | { type: 'START'; title: string; method: CaptureMethod }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'END' }
  | { type: 'TICK' }
  | { type: 'PROGRESS'; percent: number }
  | { type: 'DISMISS' };

export const createCaptureMachine = (processMeeting: ProcessMeeting = simulatedProcessing) =>
  setup({
    types: { context: {} as Context, events: {} as Events },
    actors: {
      clock: fromCallback(({ sendBack }) => {
        const timer = setInterval(() => sendBack({ type: 'TICK' }), 1000);
        return () => clearInterval(timer);
      }),
      processor: fromCallback<Events, { title: string; method: CaptureMethod }>(
        ({ sendBack, input }) =>
          processMeeting({
            ...input,
            onProgress: (percent) => sendBack({ type: 'PROGRESS', percent }),
          }),
      ),
    },
    guards: {
      isUpload: ({ event }) => event.type === 'START' && event.method === 'upload',
      isDone: ({ context }) => context.progress >= 100,
    },
    actions: {
      begin: assign(({ event }) =>
        event.type === 'START'
          ? { title: event.title.trim(), method: event.method, elapsed: 0, progress: 0 }
          : {},
      ),
    },
  }).createMachine({
    id: 'capture',
    initial: 'idle',
    context: { title: '', method: 'record', elapsed: 0, progress: 0 },
    states: {
      idle: {
        on: {
          START: [
            { guard: 'isUpload', target: 'processing', actions: 'begin' },
            { target: 'recording', actions: 'begin' },
          ],
        },
      },
      recording: {
        initial: 'running',
        states: {
          running: {
            invoke: { src: 'clock' },
            on: {
              TICK: { actions: assign({ elapsed: ({ context }) => context.elapsed + 1 }) },
              PAUSE: 'paused',
            },
          },
          paused: { on: { RESUME: 'running' } },
        },
        on: { END: 'processing' },
      },
      processing: {
        entry: assign({ progress: 0 }),
        invoke: {
          src: 'processor',
          input: ({ context }) => ({ title: context.title, method: context.method }),
        },
        on: { PROGRESS: { actions: assign({ progress: ({ event }) => event.percent }) } },
        always: { guard: 'isDone', target: 'ready' },
      },
      ready: {
        on: {
          DISMISS: 'idle',
          START: [
            { guard: 'isUpload', target: 'processing', actions: 'begin' },
            { target: 'recording', actions: 'begin' },
          ],
        },
      },
    },
  });

export type CaptureMachine = ReturnType<typeof createCaptureMachine>;
