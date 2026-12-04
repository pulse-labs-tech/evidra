// Letterpress headline — ns-ui `hero-letterpress-lockup` (QuoinLock), ported
// to Evidra tokens and to several lines. Each glyph is a metal sort sliding in
// on its own damped spring: start ±40–120px, stiffness k 120–240 s⁻², damping
// ζ 0.6–0.85, stagger 0–140ms, overshoot clamped to 4px, hard settle deadline
// 850ms. When every glyph rests, one "clunk": tracking tightens −0.01 → −0.03em
// over 90ms ease-in, the hairline chase frame snaps 101% → 100% over 160ms
// (ease-out-expo), an impression shadow flashes ~80ms, and the subhead prints
// in ink before drying to secondary over 320ms. Then it is fully static.
// The real headline is an sr-only <h1>; glyph spans are aria-hidden.
// Reduced motion: final state at once with a single 200ms fade.

import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { cn } from '../lib/cn';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rail = { offset: number; delay: number; k: number; zeta: number; animate: boolean };

const MAX_OVERSHOOT = 4;
const SETTLE_DEADLINE_MS = 850;
const BASE_TRACKING = -0.01;
const LOCKED_TRACKING = -0.03;
const CLUNK_MS = 90;
const CHASE_MS = 160;
const IMPRESSION_MS = 80;
const STAMP_HOLD_MS = 90;

export function LetterpressHeadline({
  lines,
  subhead,
  className = '',
}: {
  /** headline lines, e.g. ['Good afternoon,', 'Duong.'] */
  lines: string[];
  /** printed beneath once the headline locks */
  subhead?: ReactNode;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const blockRef = useRef<HTMLSpanElement>(null);
  const chaseRef = useRef<HTMLDivElement>(null);
  const subheadRef = useRef<HTMLParagraphElement>(null);
  const glyphRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const text = lines.join('\n');

  // per-glyph rail params, seeded off the text so repeat mounts agree. Keyed
  // on the string, not the `lines` array: a parent re-render passes a new
  // array, and re-keying would restart the animation.
  const rails = useMemo<Rail[]>(() => {
    const rand = mulberry32(text.length * 977 + 0x51a1);
    return Array.from(text.replaceAll('\n', '')).map((ch) => {
      const animate = ch.trim().length > 0;
      const sign = rand() < 0.5 ? -1 : 1;
      const mag = 40 + rand() * 80;
      return {
        offset: animate ? sign * mag : 0,
        delay: rand() * 140,
        k: 120 + rand() * 120,
        zeta: 0.6 + rand() * 0.25,
        animate,
      };
    });
  }, [text]);

  useEffect(() => {
    const root = rootRef.current;
    const block = blockRef.current;
    const chase = chaseRef.current;
    const sub = subheadRef.current;
    if (!root || !block || !chase) return;
    const spans = glyphRefs.current.slice(0, rails.length);
    let disposed = false;
    let stampTimer = 0;
    let fadeTimer = 0;
    let raf = 0;

    // translateX is paint-only, so the block's box is already the final size
    const sizeChase = () => {
      const r = block.getBoundingClientRect();
      const parent = (chase.offsetParent as HTMLElement | null)?.getBoundingClientRect();
      if (!parent || r.width < 1) return;
      const padX = 18;
      const padY = 12;
      chase.style.left = `${r.left - parent.left - padX}px`;
      chase.style.top = `${r.top - parent.top - padY}px`;
      chase.style.width = `${r.width + padX * 2}px`;
      chase.style.height = `${r.height + padY * 2}px`;
    };
    const home = () => {
      for (const s of spans) if (s) s.style.transform = 'translateX(0px)';
    };
    const ro = new ResizeObserver(sizeChase);
    ro.observe(block);
    void document.fonts.ready.then(() => !disposed && sizeChase());

    const lockUp = () => {
      home();
      block.style.transition = `letter-spacing ${CLUNK_MS}ms ease-in`;
      block.style.letterSpacing = `${LOCKED_TRACKING}em`;
      chase.style.transition = `transform ${CHASE_MS}ms ${EASE_OUT_EXPO}, opacity ${CHASE_MS}ms ${EASE_OUT_EXPO}`;
      chase.style.opacity = '1';
      chase.style.transform = 'scale(1)';
      block.style.textShadow = '0 1px 0 var(--color-line-strong)';
      if (sub) {
        sub.style.transition = 'none';
        sub.style.opacity = '1';
        sub.style.color = 'var(--color-ink)';
      }
      stampTimer = window.setTimeout(() => {
        if (disposed) return;
        block.style.transition = `letter-spacing ${CLUNK_MS}ms ease-in, text-shadow ${IMPRESSION_MS}ms ease-out`;
        block.style.textShadow = '0 0 0 transparent';
        if (sub) {
          sub.style.transition = 'color 320ms ease-out';
          sub.style.color = 'var(--color-secondary)';
        }
      }, STAMP_HOLD_MS);
    };

    if (reducedMotion()) {
      home();
      sizeChase();
      chase.style.opacity = '1';
      chase.style.transform = 'scale(1)';
      block.style.letterSpacing = `${LOCKED_TRACKING}em`;
      if (sub) {
        sub.style.opacity = '1';
        sub.style.color = 'var(--color-secondary)';
      }
      root.style.opacity = '0';
      root.style.transition = 'opacity 200ms';
      fadeTimer = window.setTimeout(() => !disposed && (root.style.opacity = '1'), 16);
      return () => {
        disposed = true;
        window.clearTimeout(fadeTimer);
        ro.disconnect();
      };
    }

    const n = spans.length;
    const p = new Float64Array(n);
    const v = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      p[i] = rails[i]?.offset ?? 0;
      const s = spans[i];
      if (s) s.style.transform = `translateX(${p[i]!.toFixed(2)}px)`;
    }
    sizeChase();

    let last = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const dt = last === 0 ? 1 / 60 : Math.min(0.032, (now - last) / 1000);
      last = now;
      const elapsed = now - start;
      const overdue = elapsed >= SETTLE_DEADLINE_MS;
      let settled = true;
      for (let i = 0; i < n; i++) {
        const rail = rails[i];
        if (!rail?.animate) continue;
        const s = spans[i];
        if (overdue) {
          // residue is < 2px by now; snap home so the lock fires on time
          p[i] = 0;
          v[i] = 0;
          if (s) s.style.transform = 'translateX(0px)';
          continue;
        }
        if (elapsed < rail.delay) {
          settled = false;
          continue;
        }
        const c = 2 * rail.zeta * Math.sqrt(rail.k);
        v[i] = v[i]! + (-rail.k * p[i]! - c * v[i]!) * dt;
        p[i] = p[i]! + v[i]! * dt;
        const startSign = rail.offset < 0 ? -1 : 1;
        if (Math.sign(p[i]!) === -startSign && Math.abs(p[i]!) > MAX_OVERSHOOT) {
          p[i] = -startSign * MAX_OVERSHOOT;
        }
        if (s) s.style.transform = `translateX(${p[i]!.toFixed(2)}px)`;
        if (Math.abs(p[i]!) > 0.3 || Math.abs(v[i]!) > 2) settled = false;
      }
      if (settled) {
        lockUp();
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(stampTimer);
      ro.disconnect();
    };
  }, [rails]);

  let glyph = 0;
  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <h1 className="sr-only">{lines.join(' ')}</h1>
      <div className="relative inline-block">
        <span
          ref={blockRef}
          aria-hidden="true"
          className="relative z-10 block font-semibold leading-[1.08] text-ink"
          style={{ fontSize: 'clamp(2.25rem, 5.2vw, 4rem)', letterSpacing: `${BASE_TRACKING}em` }}
        >
          {text.split('\n').map((line, l) => (
            <span key={l} className="block whitespace-pre">
              {Array.from(line).map((ch) => {
                const i = glyph++;
                return (
                  <span
                    key={i}
                    ref={(el) => {
                      glyphRefs.current[i] = el;
                    }}
                    className="inline-block will-change-transform"
                  >
                    {ch === ' ' ? ' ' : ch}
                  </span>
                );
              })}
            </span>
          ))}
        </span>
        {/* the chase: a hairline frame that snaps around the locked block */}
        <div
          ref={chaseRef}
          aria-hidden="true"
          className="pointer-events-none absolute border border-line"
          style={{ opacity: 0, transform: 'scale(1.01)' }}
        />
      </div>
      {subhead && (
        <p
          ref={subheadRef}
          className="mt-6 max-w-xl text-base leading-relaxed text-secondary"
          style={{ opacity: 0 }}
        >
          {subhead}
        </p>
      )}
    </div>
  );
}
