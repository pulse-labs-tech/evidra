// ProcessingChip — ns-ui `glory-hole-cycle`, the pulsing-dot replacement for
// "still actively processing". A soft radial disc on a small canvas reheats and
// cools on a fixed 4.0s beat, like glass brought back to working heat: a 0.7s
// cubic ease-out ramp of luminance 0.18 → 0.92, then 3.3s of exponential
// radiative cooling (τ = 1.1s) — fast dim, slow trail. Colour is a straight RGB
// lerp between the muted and ink tokens (never the accent), re-read every
// cycle so theme flips land within a beat. The loop pauses offscreen; reduced
// motion draws one static frame. (ns-ui uses a 36px disc; it is a size prop
// here, default 28, so the chip also fits inline rows.)

import { useEffect, useRef } from 'react';
import { type Rgb, toRgb } from '../lib/caustics';
import { reducedMotion } from '../lib/motion';
import { cn } from '../lib/cn';

const CYCLE = 4;
const RAMP = 0.7;
const TAU = 1.1;
const L_MIN = 0.18;
const L_MAX = 0.92;

const luminance = (t: number) => {
  const p = t % CYCLE;
  if (p < RAMP) return L_MIN + (L_MAX - L_MIN) * (1 - Math.pow(1 - p / RAMP, 3));
  return L_MIN + (L_MAX - L_MIN) * Math.exp(-(p - RAMP) / TAU);
};

export function ProcessingChip({
  label,
  size = 28,
  bare = false,
  className = '',
}: {
  label: string;
  size?: number;
  /** no pill chrome — for use inside an existing row or button */
  bare?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(size * dpr);
    c.style.width = c.style.height = `${size}px`;
    let muted: Rgb = [100, 116, 139];
    let ink: Rgb = [15, 23, 42];
    const readInk = () => {
      c.style.color = 'var(--color-secondary)';
      muted = toRgb(getComputedStyle(c).color);
      c.style.color = 'var(--color-ink)';
      ink = toRgb(getComputedStyle(c).color);
      c.style.color = '';
    };
    const draw = (L: number) => {
      const [r, g, b] = muted.map((m, i) => Math.round(m + ((ink[i] ?? m) - m) * L));
      const mid = size / 2;
      const grad = ctx.createRadialGradient(mid, mid, 0, mid, mid, size * 0.6);
      grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
      grad.addColorStop(0.7, `rgba(${r},${g},${b},0.55)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    };
    readInk();
    if (reducedMotion()) {
      draw(0.55);
      return;
    }
    let raf = 0;
    let visible = true;
    let lastCycle = -1;
    const frame = (now: number) => {
      const t = now / 1000;
      const cycle = Math.floor(t / CYCLE);
      if (cycle !== lastCycle) {
        lastCycle = cycle;
        readInk();
      }
      draw(luminance(t));
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(c);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [size]);

  return (
    <span
      role="status"
      className={cn(
        `inline-flex items-center gap-2 text-xs font-medium text-secondary ${bare ? '' : 'rounded-full border border-line bg-surface py-1 pl-1 pr-3'}`,
        className,
      )}
    >
      <span className="relative inline-flex shrink-0 overflow-hidden rounded-full">
        <canvas ref={canvas} aria-hidden="true" width={size} height={size} className="block" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-ink/10"
        />
      </span>
      {label}
    </span>
  );
}
