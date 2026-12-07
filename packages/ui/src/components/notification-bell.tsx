// NotificationBell — ns-ui `notification-bell-swing`. The clapper swings on a
// real damped harmonic oscillator (accel = −K·angle − C·velocity, K≈90, C≈6.4,
// clamped to ±34°) written straight to two SVG groups on a rAF loop with no
// React state: the clapper takes the full angle, the bell body recoils the
// other way at 0.22×. An arrival doesn't restart the swing, it ADDS an impulse
// to the current velocity, so a burst reads as one wilder swing that damps out.
// The badge squashes on each arrival; the loop stops itself at rest.
// Evidra: styled as an icon-only ghost Button (buttonClass), so hover, focus
// ring, press and size match the rest of the kit.

import { useEffect, useRef } from 'react';
import { buttonClass } from './button';
import { tooltipProps } from './tooltip';
import { reducedMotion } from '../lib/motion';
import { cn } from '../lib/cn';

const IMPULSE = 230; // deg/s added per arrival
const K = 90;
const C = 6.4;
const MAX = 34;

export function NotificationBell({
  count,
  onClick,
  label,
  countLabel = label,
  className = '',
}: {
  /** unread count; an increase is an arrival */
  count: number;
  onClick: () => void;
  /** the button's name and tooltip, in the app's language */
  label: string;
  /** what a screen reader hears while there are unread items ("Notifications, 3 unread") */
  countLabel?: string;
  className?: string;
}) {
  const body = useRef<SVGGElement>(null);
  const clapper = useRef<SVGGElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const sim = useRef({ angle: 0, velocity: 0, raf: 0, last: 0 });
  const previous = useRef<number | null>(null);

  const ring = (arrivals: number) => {
    if (reducedMotion() || arrivals <= 0) return;
    const s = sim.current;
    s.velocity += IMPULSE * arrivals;
    const step = (now: number) => {
      const dt = s.last ? Math.min(0.032, (now - s.last) / 1000) : 1 / 60;
      s.last = now;
      s.velocity += (-K * s.angle - C * s.velocity) * dt;
      s.angle = Math.max(-MAX, Math.min(MAX, s.angle + s.velocity * dt));
      const settled = Math.abs(s.angle) < 0.05 && Math.abs(s.velocity) < 0.5;
      if (settled) Object.assign(s, { angle: 0, velocity: 0 });
      if (clapper.current) clapper.current.style.transform = `rotate(${s.angle}deg)`;
      if (body.current) body.current.style.transform = `rotate(${-s.angle * 0.22}deg)`;
      if (settled) {
        s.raf = 0;
        s.last = 0;
        return;
      }
      s.raf = requestAnimationFrame(step);
    };
    if (!s.raf) s.raf = requestAnimationFrame(step);
  };

  useEffect(() => {
    const before = previous.current;
    previous.current = count;
    // first paint with unread items: one ring after the page settles
    if (before === null) {
      if (count > 0) {
        const t = window.setTimeout(() => ring(1), 700);
        return () => window.clearTimeout(t);
      }
      return;
    }
    if (count > before) {
      ring(count - before);
      if (badge.current && !reducedMotion())
        badge.current.animate(
          [
            { transform: 'scale(1)' },
            { transform: 'scale(1.5, 0.7)' },
            { transform: 'scale(0.85, 1.15)' },
            { transform: 'scale(1)' },
          ],
          { duration: 340, easing: 'ease-out' },
        );
    }
  }, [count]);

  useEffect(() => () => cancelAnimationFrame(sim.current.raf), []);

  return (
    <button
      type="button"
      aria-label={count > 0 ? countLabel : label}
      {...tooltipProps(label)}
      onClick={onClick}
      className={cn(buttonClass(), 'relative w-11 px-0', className)}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-5 w-5 overflow-visible"
      >
        <g ref={body} className="origin-[12px_3px] [transform-box:view-box]">
          <path d="M12 3v1.6" />
          <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15Z" />
        </g>
        <g ref={clapper} className="origin-[12px_6px] [transform-box:view-box]">
          <path d="M12 18v1.2" />
          <circle cx="12" cy="20.4" r="1.2" fill="currentColor" stroke="none" />
        </g>
      </svg>
      {count > 0 && (
        <span
          ref={badge}
          aria-hidden="true"
          className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-action px-1 font-mono text-[10px] font-semibold leading-none text-on-action ring-2 ring-surface"
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  );
}
