// While a recording plays, the transcript keeps the passage under the playhead
// in view, the way lyrics follow a song. Scrolling by hand (wheel, touch, the
// scroll keys) stops following so the reader can look elsewhere; `away` is then
// true while that passage is off screen, and `resume` brings it back. Pressing
// play again follows again.

import { reducedMotion } from '@evidra/ui';
import { useEffect, useState } from 'react';
import { isTypingTarget } from '../shell/use-shortcuts';

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);
/** the sticky mini player above, the mobile tab bar below: a passage there is not "in view" */
const VIEW_MARGIN = '-64px 0px -96px 0px';

const passage = (start: number) => document.getElementById(`segment-${start}`);

/** The box that scrolls the passages: their own list when it scrolls, else the page. */
function scroller(element: HTMLElement) {
  for (let box = element.parentElement; box; box = box.parentElement) {
    const { overflowY } = getComputedStyle(box);
    if ((overflowY === 'auto' || overflowY === 'scroll') && box.scrollHeight > box.clientHeight)
      return box;
  }
  return null;
}

/**
 * Centres a passage in the box that scrolls it, unless it already sits in that
 * box's middle band. Only that one box moves (scrollIntoView would move the
 * page as well, and shift the layout around the list).
 */
export function bringIntoView(start: number, always = false) {
  const element = passage(start);
  if (!element) return;
  const box = scroller(element);
  const view = box ? box.getBoundingClientRect() : { top: 0, height: innerHeight };
  const { top, height } = element.getBoundingClientRect();
  const offset = top - view.top;
  if (!always && offset >= view.height * 0.15 && offset + height <= view.height * 0.85) return;
  (box ?? window).scrollBy({
    top: offset - (view.height - height) / 2,
    behavior: reducedMotion() ? 'auto' : 'smooth',
  });
}

export function useFollowPlayhead(activeStart: number, playing: boolean) {
  const [following, setFollowing] = useState(true);
  const [inView, setInView] = useState(true);

  // play (again) means "take me there"
  const [wasPlaying, setWasPlaying] = useState(playing);
  if (playing !== wasPlaying) {
    setWasPlaying(playing);
    if (playing) setFollowing(true);
  }

  // the reader scrolls by hand while it plays: stop following
  useEffect(() => {
    if (!playing) return;
    const stop = () => setFollowing(false);
    const keys = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.key) && !isTypingTarget(e.target)) stop();
    };
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchmove', stop, { passive: true });
    window.addEventListener('keydown', keys);
    return () => {
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('keydown', keys);
    };
  }, [playing]);

  // the playhead crosses into another passage: bring it into view
  useEffect(() => {
    if (playing && following && activeStart >= 0) bringIntoView(activeStart);
  }, [activeStart, playing, following]);

  // whether that passage is on screen (for the way back to it)
  useEffect(() => {
    const element = activeStart >= 0 ? passage(activeStart) : null;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry!.isIntersecting), {
      rootMargin: VIEW_MARGIN,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [activeStart]);

  return {
    away: playing && activeStart >= 0 && !inView,
    resume: () => {
      setFollowing(true);
      bringIntoView(activeStart, true);
    },
  };
}
