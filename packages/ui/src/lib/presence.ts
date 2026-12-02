// Mount/unmount with an exit: keeps a popup's real nodes on screen while it
// plays its close, instead of unmounting at once (an abrupt cut) or cloning a
// detached copy (costly, and it loses typed values and canvas pixels).
//
//   const ref = useRef<HTMLDivElement>(null);
//   const present = usePresence(open, ref, (el) => el.animate(OUT, { duration }));
//   {present && <div ref={ref}>…</div>}
//
// While `open` is true the thing is present. When it turns false the exit
// runs on the live element, and only then is it dropped. Reopening during the
// exit cancels it. The drop is timer-driven (a throttled tab can't strand it)
// and the exit is skipped under reduced motion.

import { type RefObject, useLayoutEffect, useRef, useState } from 'react';
import { reducedMotion } from './motion';

/** Builds the exit on the live element; return the longest-running animation. */
export type Exit<T extends HTMLElement> = (el: T) => Animation | null | undefined;

export function usePresence<T extends HTMLElement>(
  open: boolean,
  ref: RefObject<T | null>,
  exit: Exit<T>,
): boolean {
  const [present, setPresent] = useState(open);
  // adjust during render, not in an effect: opening shows it on this paint
  if (open && !present) setPresent(true);
  // the latest exit builder, read when the exit starts (not a dependency, so a
  // re-render mid-exit never restarts it)
  const exitRef = useRef(exit);
  useLayoutEffect(() => {
    exitRef.current = exit;
  });

  useLayoutEffect(() => {
    // an exit may leave the node click-through; (re)opening restores it
    if (open) {
      if (ref.current) ref.current.style.pointerEvents = '';
      return;
    }
    if (!present) return;
    const el = ref.current;
    const animation = el && !reducedMotion() ? exitRef.current(el) : null;
    if (!animation) {
      setPresent(false);
      return;
    }
    // the timing is known up front, so a timer ends it even if the tab is throttled
    const timing = animation.effect?.getComputedTiming();
    const total = Number(timing?.endTime ?? 0);
    const timer = window.setTimeout(() => setPresent(false), total + 20);
    return () => {
      window.clearTimeout(timer);
      // reopened mid-exit: drop the exit and let the enter take over
      for (const a of el?.getAnimations({ subtree: true }) ?? []) a.cancel();
    };
  }, [open, present, ref]);

  return present;
}
