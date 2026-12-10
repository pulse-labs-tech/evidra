// One capture actor for the whole workspace, so the recording banner, the
// live screen and the processing screen all read the same session.
//
// Subscriptions are narrow on purpose: the clock ticks every second while
// recording, and only the few elements that print the time may re-render on
// it. Read status with useCaptureStatus (changes on transitions only), and
// the clock / progress with their own hooks in the smallest component that
// shows them.

import { createActorContext } from '@xstate/react';
import { createCaptureMachine } from './capture-machine';

export const CaptureContext = createActorContext(createCaptureMachine());

/** Notes taken while recording, before the meeting exists; a real meeting takes them over. */
export const DRAFT_NOTES = 'capture-draft';

type Status = {
  recording: boolean;
  paused: boolean;
  /** processing, or finished and not yet dismissed */
  processing: boolean;
  ready: boolean;
  failed: boolean;
  /** a failed processing can be retried; a recording that never started cannot */
  canRetry: boolean;
  title: string;
};

const sameStatus = (a: Status, b: Status) =>
  a.recording === b.recording &&
  a.paused === b.paused &&
  a.processing === b.processing &&
  a.ready === b.ready &&
  a.failed === b.failed &&
  a.canRetry === b.canRetry &&
  a.title === b.title;

export const useCaptureStatus = () =>
  CaptureContext.useSelector(
    (s): Status => ({
      recording: s.matches('recording'),
      paused: s.matches({ recording: 'paused' }),
      processing: s.matches('processing') || s.matches('ready') || s.matches('failed'),
      ready: s.matches('ready'),
      failed: s.matches('failed'),
      canRetry: s.context.failedWhile === 'processing',
      title: s.context.title,
    }),
    sameStatus,
  );

/** Seconds recorded; re-renders the caller every second while recording. */
export const useCaptureElapsed = () => CaptureContext.useSelector((s) => s.context.elapsed);

/** Processing progress 0–100. */
export const useCaptureProgress = () => CaptureContext.useSelector((s) => s.context.progress);

/** Set once processing finishes or fails; changes on those transitions only. */
export const useCaptureResult = () => CaptureContext.useSelector((s) => s.context.result);
export const useCaptureError = () => CaptureContext.useSelector((s) => s.context.error);

/** Sends events; never re-renders the caller. */
export const useCaptureSend = () => CaptureContext.useActorRef().send;

/**
 * Forgets the transcript just made once its meeting is deleted (`meetingId`) or every meeting is
 * (none given): Home, the bell and the transcription dialog stop offering a meeting that is gone.
 * Never re-renders the caller.
 */
export function useForgetCaptureResult() {
  const actor = CaptureContext.useActorRef();
  return (meetingId?: string) => {
    const now = actor.getSnapshot();
    if (now.matches('ready') && (!meetingId || now.context.result?.meetingId === meetingId))
      actor.send({ type: 'DISMISS' });
  };
}
