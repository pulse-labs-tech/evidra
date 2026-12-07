// Theme switch — light/dark as a real switch (role="switch", aria-checked =
// dark), built on the mechanics of ns-ui `switch-eclipse` (UmbraToggle): a
// press or key settles over 220ms ease-out-expo; a drag past 3px tracks the
// pointer 1:1 (no transition) and snaps to the nearer side on release; a
// cancelled gesture never commits. Reduced motion: every change snaps.
// Evidra changes: instead of the eclipse discs, the 64×32 track carries a Sun
// and a Moon from the app's own icon set (Phosphor, same size and weight) with
// even padding, and a raised thumb slides under the current one. The current
// glyph (both bold) takes its colour (warm sun, accent-purple moon) and turns upright; the other
// rests grey, rotated a quarter, so the change reads at a glance. The track
// sits inside a 44px-tall button for the hit target (hover border and focus
// ring reach it through group variants); toggling goes through the native
// click (pointer, keyboard and assistive tech alike) and a drag swallows the
// click it ends in; the shared tooltip names the action and is re-labelled when
// a key press flips the switch under it.

import { type PointerEvent, useLayoutEffect, useRef } from 'react';
import { cn } from '../lib/cn';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';
import { Icon } from './icon';
import { retitleTooltip, tooltipProps } from './tooltip';

const TRACK_W = 64;
const TRACK_H = 32;
const INSET = 2; // thumb gap inside the 1px border
const THUMB = TRACK_H - 2 - INSET * 2; // 26
const TRAVEL = TRACK_W - 2 - INSET * 2 - THUMB; // 32
const SETTLE_MS = 220;
const DRAG_SLOP = 3;

const SUN = 'color-mix(in oklab, var(--color-highlight), var(--color-warning))';

export type ThemeSwitchLabels = {
  /** the switch's name: "Dark theme" */
  name: string;
  /** the tooltip while dark: "Switch to light theme" */
  toLight: string;
  /** the tooltip while light: "Switch to dark theme" */
  toDark: string;
};

export function ThemeSwitch({
  dark,
  onDarkChange,
  labels,
  className,
}: {
  dark: boolean;
  onDarkChange: (dark: boolean) => void;
  labels: ThemeSwitchLabels;
  className?: string;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const painted = useRef(false);
  const drag = useRef({ down: false, moved: false, startX: 0, fraction: 0, swallowClick: false });
  const tipText = dark ? labels.toLight : labels.toDark;

  /** Places the thumb at a fraction (0 light → 1 dark); `animate` eases it. */
  const place = (fraction: number, animate: boolean) => {
    const thumb = thumbRef.current;
    if (!thumb) return;
    thumb.style.transition = animate ? `transform ${SETTLE_MS}ms ${EASE_OUT_EXPO}` : 'none';
    thumb.style.transform = `translateX(${TRAVEL * fraction}px)`;
  };

  // reflect the theme before paint (snapping the first time), unless a drag
  // is in charge of the thumb
  useLayoutEffect(() => {
    if (drag.current.down) return;
    drag.current.fraction = dark ? 1 : 0;
    place(drag.current.fraction, painted.current && !reducedMotion());
    painted.current = true;
  }, [dark]);

  // an open tooltip follows the new action, after the page has taken the new
  // scheme (the caller's own layout effects run after this one)
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => retitleTooltip(buttonRef.current, tipText));
    return () => cancelAnimationFrame(frame);
  }, [tipText]);

  const settle = () => place(dark ? 1 : 0, !reducedMotion());

  const follow = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = clientX - rect.left - 1 - INSET - THUMB / 2;
    drag.current.fraction = Math.min(1, Math.max(0, x / TRAVEL));
    place(drag.current.fraction, false);
  };

  const release = (e: PointerEvent<HTMLButtonElement>) => {
    drag.current.down = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const tip = tooltipProps(tipText);
  const glyph = (current: boolean) =>
    cn(
      'relative h-4 w-4 transition-[color,rotate] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
      current ? 'rotate-0' : '-rotate-90 text-secondary',
    );

  return (
    <button
      ref={buttonRef}
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={labels.name}
      className={cn(
        'group inline-flex min-h-11 shrink-0 touch-none select-none items-center justify-center rounded-full px-0.5 outline-none',
        className,
      )}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        Object.assign(drag.current, { down: true, moved: false, startX: e.clientX });
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d.down) return;
        if (!d.moved && Math.abs(e.clientX - d.startX) > DRAG_SLOP) d.moved = true;
        if (d.moved) follow(e.clientX);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        if (!d.down) return;
        release(e);
        // a plain press is left to the click below; a drag decides here and
        // swallows the click the browser fires after it
        if (!d.moved) return;
        d.swallowClick = true;
        const next = d.fraction >= 0.5;
        if (next !== dark) onDarkChange(next);
        else settle();
      }}
      onPointerCancel={(e) => {
        if (!drag.current.down) return;
        release(e);
        settle();
      }}
      onClick={() => {
        if (drag.current.swallowClick) {
          drag.current.swallowClick = false;
          return;
        }
        onDarkChange(!dark);
      }}
      onKeyDown={(e) => {
        // holding Enter must not machine-gun the switch
        if (e.repeat) e.preventDefault();
      }}
      onPointerEnter={tip.onPointerEnter}
      onPointerLeave={tip.onPointerLeave}
      onFocus={tip.onFocus}
      onBlur={tip.onBlur}
    >
      <span
        ref={trackRef}
        aria-hidden="true"
        className="relative flex items-center rounded-full border border-line bg-subtle transition-[border-color,box-shadow] duration-150 ease-out group-hover:border-line-strong group-focus-visible:ring-2 group-focus-visible:ring-focus group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-surface"
        style={{ width: TRACK_W, height: TRACK_H, padding: INSET }}
      >
        <span
          ref={thumbRef}
          className="absolute rounded-full bg-surface shadow-thumb ring-1 ring-line-strong"
          style={{ left: INSET, top: INSET, width: THUMB, height: THUMB }}
        />
        {/* each glyph centred on a thumb-sized slot, so the thumb lands exactly
            under it and the padding is even all round; one weight for both */}
        <span className="flex w-full items-center justify-between">
          <span
            className="flex items-center justify-center"
            style={{ width: THUMB, height: THUMB }}
          >
            <span className={glyph(!dark)} style={dark ? undefined : { color: SUN }}>
              <Icon name="sun" weight="bold" className="h-4 w-4" />
            </span>
          </span>
          <span
            className="flex items-center justify-center"
            style={{ width: THUMB, height: THUMB }}
          >
            <span className={cn(glyph(dark), dark && 'text-accent')}>
              <Icon name="moon" weight="bold" className="h-4 w-4" />
            </span>
          </span>
        </span>
      </span>
    </button>
  );
}
