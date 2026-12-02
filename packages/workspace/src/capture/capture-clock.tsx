// Leaf components for the values that change every tick, so the screens
// around them stay still while the clock runs.

import { formatTime } from '@evidra/core';
import { CaptureContext, useCaptureElapsed, useCaptureProgress } from './capture-context';

/** "02:34" — the recorded time. */
export function CaptureClock({ className }: { className?: string }) {
  return <span className={className}>{formatTime(useCaptureElapsed())}</span>;
}

/** "40" — processing progress, without the percent sign. */
export function CaptureProgressValue() {
  return <>{useCaptureProgress()}</>;
}

/** Reads the clock at event time (e.g. a bookmark) without subscribing to it. */
export const useReadElapsed = () => {
  const actor = CaptureContext.useActorRef();
  return () => actor.getSnapshot().context.elapsed;
};
