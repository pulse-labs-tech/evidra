// HoldToConfirm — ns-ui `confirm-hold-ink`. A destructive action that has to be
// held: ink (the ink token) pours up from the press point with a live rippling
// meniscus and faint grain, and the button micro-shakes under pressure near the
// top. Releasing early (pointer up/cancel, blur, key up) recoils the ink on an
// elastic damped spring. A full fill pops the button once, swaps the label and
// confirms. The label inverts over the ink with a difference blend. Works with
// pointer and keyboard (hold Space or Enter). Reduced motion keeps the hold but
// draws a plain fill — no waves, grain, shake or pop. The loop sleeps at rest.

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type Rgb, toRgb } from '../lib/caustics';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';
import { cn } from '../lib/cn';

export function HoldToConfirm({
  children,
  confirmedLabel,
  onConfirm,
  duration = 1200,
  className = '',
}: {
  children: ReactNode;
  /** shown once the hold completes ("Done"), in the app's language */
  confirmedLabel: ReactNode;
  onConfirm: () => void;
  /** ms of holding needed to confirm */
  duration?: number;
  className?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);
  const sim = useRef({
    fill: 0,
    v: 0,
    holding: false,
    x: 0.5,
    t: 0,
    // the fill follows the wall clock from the press, so a throttled or
    // janky frame rate can never make the hold take longer than `duration`
    since: 0,
    from: 0,
    raf: 0,
    last: 0,
    ink: [28, 27, 25] as Rgb,
    w: 0,
    h: 0,
    dpr: 1,
  });
  const confirm = useRef(onConfirm);
  confirm.current = onConfirm;

  const draw = () => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    const s = sim.current;
    if (!c || !ctx) return;
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.w, s.h);
    const fill = Math.max(0, Math.min(1, s.fill));
    if (fill <= 0) return;
    const [r, g, b] = s.ink;
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    const level = s.h * (1 - fill);
    if (reducedMotion()) {
      ctx.fillRect(0, level, s.w, s.h - level);
      return;
    }
    // meniscus: two travelling sines plus a bulge where the ink pours in
    const amp = 2.2 * (s.holding ? 1 : 0.6) * (1 - fill * 0.6);
    const px = s.x * s.w;
    ctx.beginPath();
    ctx.moveTo(0, s.h);
    for (let x = 0; x <= s.w; x += 3) {
      const bulge = 6 * (1 - fill) * Math.exp(-((x - px) ** 2) / (2 * 28 ** 2));
      ctx.lineTo(
        x,
        level +
          Math.sin(x * 0.08 + s.t * 6) * amp +
          Math.sin(x * 0.15 - s.t * 4) * amp * 0.5 -
          bulge,
      );
    }
    ctx.lineTo(s.w, s.h);
    ctx.closePath();
    ctx.fill();
    // grain
    ctx.fillStyle = `rgba(${255 - r},${255 - g},${255 - b},0.07)`;
    for (let i = 0; i < 36; i++)
      ctx.fillRect(Math.random() * s.w, level + Math.random() * (s.h - level), 1, 1);
  };

  const loop = (now: number) => {
    const s = sim.current;
    const dt = s.last ? Math.min(0.032, (now - s.last) / 1000) : 1 / 60;
    s.last = now;
    s.t += dt;
    if (s.holding) {
      s.fill = s.from + (now - s.since) / duration;
      s.v = 0;
      const shake = !reducedMotion() && s.fill > 0.8 ? (Math.random() - 0.5) * 1.2 : 0;
      if (button.current) button.current.style.translate = `${shake}px 0`;
      if (s.fill >= 1) {
        s.fill = 1;
        s.holding = false;
        if (button.current) button.current.style.translate = '';
        draw();
        setDone(true);
        if (!reducedMotion())
          button.current?.animate(
            [{ scale: '1' }, { scale: '1.06' }, { scale: '0.98' }, { scale: '1' }],
            { duration: 380, easing: EASE_OUT_EXPO },
          );
        window.setTimeout(() => confirm.current(), 260);
        s.raf = 0;
        s.last = 0;
        return;
      }
    } else {
      // elastic recoil (k=170, ζ≈0.35)
      s.v += (-170 * s.fill - 2 * 0.35 * Math.sqrt(170) * s.v) * dt;
      s.fill += s.v * dt;
      if (Math.abs(s.fill) < 0.002 && Math.abs(s.v) < 0.01) {
        s.fill = 0;
        s.v = 0;
        draw();
        s.raf = 0;
        s.last = 0;
        return;
      }
    }
    draw();
    s.raf = requestAnimationFrame(loop);
  };

  const start = (x: number) => {
    const s = sim.current;
    const b = button.current;
    const c = canvas.current;
    if (done || s.holding || !b || !c) return;
    const rect = b.getBoundingClientRect();
    s.dpr = Math.min(2, window.devicePixelRatio || 1);
    s.w = rect.width;
    s.h = rect.height;
    c.width = Math.round(s.w * s.dpr);
    c.height = Math.round(s.h * s.dpr);
    c.style.color = 'var(--color-ink)';
    s.ink = toRgb(getComputedStyle(c).color);
    s.x = x;
    s.from = Math.max(0, s.fill); // re-grabbing mid-recoil continues from the current level
    s.since = performance.now();
    s.holding = true;
    if (!s.raf) s.raf = requestAnimationFrame(loop);
  };
  const release = () => {
    const s = sim.current;
    if (!s.holding) return;
    s.holding = false;
    if (button.current) button.current.style.translate = '';
    if (!s.raf) s.raf = requestAnimationFrame(loop);
  };
  useEffect(() => () => cancelAnimationFrame(sim.current.raf), []);

  return (
    <button
      ref={button}
      type="button"
      aria-disabled={done}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        start((e.clientX - r.left) / r.width);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onBlur={release}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start(0.5);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') release();
      }}
      className={cn(
        `relative isolate inline-flex min-h-11 touch-none select-none items-center justify-center overflow-hidden rounded-md border border-ink/70 bg-surface px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus`,
        className,
      )}
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
      />
      <span className="text-white mix-blend-difference">{done ? confirmedLabel : children}</span>
    </button>
  );
}
