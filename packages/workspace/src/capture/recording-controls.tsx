// The floating control pill under the live transcript: elapsed time, a level
// meter, bookmark, pause/resume and "Stop & review". It sticks to the viewport
// bottom (above the tab bar on a phone) while the page scrolls.

import { Button, cn } from '@evidra/ui';
import type { ReactNode } from 'react';
import { CaptureClock } from './capture-clock';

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
            'h-6 w-0.5 origin-center rounded-full',
            paused
              ? 'scale-y-20 bg-secondary'
              : 'scale-y-60 bg-danger motion-safe:animate-level motion-reduce:scale-y-60',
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
  /** a real input meter; omitted → the decorative bars of the simulated session */
  meter?: ReactNode;
  onBookmark: () => void;
  onTogglePause: () => void;
  onStop: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Recording controls"
      className="sticky bottom-24 z-10 mx-auto mt-4 flex w-full flex-wrap items-center justify-center gap-2 rounded-3xl border border-line-strong bg-surface p-2 shadow-lg shadow-slate-950/10 sm:w-fit sm:rounded-full md:bottom-6"
    >
      <div className="flex min-h-11 items-center gap-2.5 px-3">
        <span
          className={cn(
            'h-2.5 w-2.5 shrink-0 rounded-full',
            paused ? 'bg-secondary' : 'bg-danger motion-safe:animate-pulse',
          )}
        />
        <CaptureClock className="font-mono text-sm font-medium tabular-nums" />
        {meter ?? <LevelBars paused={paused} />}
      </div>
      <Button icon="bookmark" variant="secondary" className="rounded-full" onClick={onBookmark}>
        Bookmark
      </Button>
      <Button
        icon={paused ? 'play' : 'pause'}
        variant="secondary"
        className="rounded-full"
        aria-pressed={paused}
        onClick={onTogglePause}
      >
        {paused ? 'Resume' : 'Pause'}
      </Button>
      <Button
        className="rounded-full bg-ink px-4 text-surface hover:bg-secondary hover:text-surface"
        onClick={onStop}
      >
        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-sm bg-current" />
        Stop & review
      </Button>
    </div>
  );
}
