// The floating control pill at the foot of the session's transcript column: a
// live chip (elapsed time and level meter), bookmark, pause/resume and "Stop &
// review". `FloatingBar` places it (and what takes its place: the idle pill
// before recording, the progress card after) in the same spot.
// The one place colour is spent freely, each hue for what it means: the red
// chip is "on air" (it goes grey while paused), pause/resume is the accent's
// tonal control, and stopping is the solid red action.

import { useMessages } from '@evidra/i18n';
import { Button, cn } from '@evidra/ui';
import type { ReactNode } from 'react';
import { captureMessages } from '../messages/capture';
import { CaptureClock } from './capture-clock';

/** The pill's own surface; `FloatingBar` places it. */
export const pillClass =
  'flex w-full flex-wrap items-center justify-center gap-2 rounded-3xl border border-line-strong bg-surface p-2 shadow-menu sm:w-fit sm:rounded-full';

/** Floats its child at the bottom centre of the nearest positioned box. */
export function FloatingBar({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-3 [&>*]:pointer-events-auto">
      {children}
    </div>
  );
}

const BAR_DELAYS = [0, -0.42, -0.18, -0.7, -0.3];

/** Level bars driven by CSS alone; still while paused or with reduced motion. */
function LevelBars({ paused }: { paused: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-6 items-center gap-0.5">
      {BAR_DELAYS.map((delay, i) => (
        <span
          key={i}
          style={paused ? undefined : { animationDelay: `${delay}s` }}
          className={cn(
            'h-6 w-0.5 origin-center rounded-full bg-current',
            paused ? 'scale-y-20' : 'scale-y-60 motion-safe:animate-level motion-reduce:scale-y-60',
          )}
        />
      ))}
    </span>
  );
}

export function RecordingControls({
  paused,
  meter,
  onBookmark,
  onTogglePause,
  onStop,
}: {
  paused: boolean;
  /** a real input meter; omitted → still bars (the host cannot read a level) */
  meter?: ReactNode;
  onBookmark: () => void;
  onTogglePause: () => void;
  onStop: () => void;
}) {
  const t = useMessages(captureMessages).controls;
  return (
    <div role="region" aria-label={t.label} className={pillClass}>
      <div
        className={cn(
          'flex min-h-11 items-center gap-2.5 rounded-full px-3.5 transition-colors duration-300 motion-reduce:transition-none',
          paused ? 'bg-subtle text-secondary' : 'bg-danger-subtle text-danger',
        )}
      >
        <span
          className={cn(
            'h-2.5 w-2.5 shrink-0 rounded-full bg-current',
            !paused && 'motion-safe:animate-pulse',
          )}
        />
        <CaptureClock className="font-mono text-sm font-semibold tabular-nums" />
        {meter ?? <LevelBars paused={paused} />}
      </div>
      <Button icon="bookmark" variant="secondary" className="rounded-full" onClick={onBookmark}>
        {t.bookmark}
      </Button>
      <Button
        icon={paused ? 'play' : 'pause'}
        variant="tonal"
        className="rounded-full"
        aria-pressed={paused}
        onClick={onTogglePause}
      >
        {paused ? t.resume : t.pause}
      </Button>
      <Button variant="danger" className="rounded-full px-4" onClick={onStop}>
        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm bg-current" />
        {t.stop}
      </Button>
    </div>
  );
}
