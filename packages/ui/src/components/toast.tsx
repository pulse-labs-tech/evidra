import { useRef } from 'react';
import { Button } from './button';
import { Icon } from './icon';
import { cn } from '../lib/cn';
import { usePresence } from '../lib/presence';

// Toast — ns-ui `toast-undo-fuse`: the remaining lifetime is the toast's own
// bottom border burning right-to-left with an ember at the front. The burn's
// animationend dismisses it; hover or focus pauses the fuse (and the timer).
// Motion: rises in over 420ms ease-out-expo; leaves (open → false) by sinking
// 8px and fading over 180ms on the live node (usePresence). Every animated
// property is transform or opacity, the ember included, so a toast never
// makes the page lay out per frame.
export function Toast({
  message,
  open = true,
  onDismiss,
  className = '',
}: {
  message: string;
  /** false plays the exit and then unmounts */
  open?: boolean;
  onDismiss: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const present = usePresence(open, ref, (el) => {
    el.style.pointerEvents = 'none';
    return el.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(8px) scale(0.98)' },
      ],
      { duration: 180, easing: 'ease-out', fill: 'forwards' },
    );
  });
  if (!present) return null;
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      tabIndex={-1}
      className={cn(
        `group/toast flex items-center gap-3 overflow-hidden rounded-xl border border-ink bg-ink py-1 pl-4 pr-1 text-sm text-surface shadow-xl shadow-slate-950/25 animate-toast-in motion-reduce:animate-none`,
        className,
      )}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-success text-white">
        <Icon name="check" weight="bold" className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1 py-2.5 leading-5">{message}</span>
      <Button
        aria-label="Dismiss notification"
        icon="close"
        className="text-surface/70 hover:bg-surface/10 hover:text-surface"
        onClick={onDismiss}
      />
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-surface/15" />
      <span
        aria-hidden="true"
        onAnimationEnd={onDismiss}
        className="absolute inset-x-0 bottom-0 h-px origin-left bg-surface/60 animate-fuse-burn group-hover/toast:[animation-play-state:paused] group-focus-within/toast:[animation-play-state:paused]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-px h-[3px] animate-fuse-ember group-hover/toast:[animation-play-state:paused] group-focus-within/toast:[animation-play-state:paused] motion-reduce:hidden"
      >
        <span className="absolute right-0 top-0 h-[3px] w-[3px] translate-x-1/2 rounded-full bg-surface shadow-[0_0_6px_1px] shadow-surface/70" />
      </span>
    </div>
  );
}
