import { useRef } from 'react';
import { Button } from './button';
import { Icon } from './icon';
import { cn } from '../lib/cn';
import { usePresence } from '../lib/presence';

// Toast — ns-ui `toast-undo-fuse`: the remaining lifetime is the toast's own
// bottom border burning right-to-left with an ember at the front. The burn's
// animationend dismisses it; hover or focus pauses the fuse (and the timer),
// Escape dismisses it. As in ns-ui the toast is the page's own surface with a
// hairline border and a 12px radius (never an inverted slab, which glares on
// the dark scheme); the single accent goes on the check and the fuse.
// Motion: rises in over 420ms ease-out-expo; leaves (open → false) by sinking
// 8px and fading over 180ms on the live node (usePresence). Every animated
// property is transform or opacity, the ember included, so a toast never
// makes the page lay out per frame.
export function Toast({
  message,
  dismissLabel,
  open = true,
  onDismiss,
  className = '',
}: {
  message: string;
  /** the name of the dismiss button, in the app's language */
  dismissLabel: string;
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
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onDismiss();
        }
      }}
      className={cn(
        `group/toast flex items-center gap-3 overflow-hidden rounded-xl border border-line-strong bg-surface py-1.5 pl-3.5 pr-1.5 text-sm text-ink shadow-menu animate-toast-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:animate-none`,
        className,
      )}
    >
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-subtle text-accent">
        <Icon name="check" weight="bold" className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0 flex-1 py-2 leading-snug">{message}</span>
      <Button
        aria-label={dismissLabel}
        icon="close"
        variant="ghost"
        className="text-secondary hover:text-ink"
        onClick={onDismiss}
      />
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-line" />
      <span
        aria-hidden="true"
        onAnimationEnd={onDismiss}
        className="absolute inset-x-0 bottom-0 h-px origin-left bg-accent animate-fuse-burn group-hover/toast:[animation-play-state:paused] group-focus-within/toast:[animation-play-state:paused]"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-px h-[3px] animate-fuse-ember group-hover/toast:[animation-play-state:paused] group-focus-within/toast:[animation-play-state:paused] motion-reduce:hidden"
      >
        <span className="absolute right-0 top-0 h-[3px] w-[3px] translate-x-1/2 rounded-full bg-accent" />
      </span>
    </div>
  );
}
