import { useEffect, useLayoutEffect, useRef } from 'react';
import { cn } from '../lib/cn';
import { reducedMotion } from '../lib/motion';
import { Button } from './button';

// Tabs — ns-ui `tabs-carriage`: the active underline is a carriage on the
// tablist's bottom rail, driven by underdamped springs (k=380, zeta=0.72) on a
// direct-DOM rAF loop. It stretches with speed, a move back to a lower tab is a
// carriage return (extra kick + a small hop), and resizes re-seat it instantly.
export function Tabs({
  label,
  values,
  labels,
  value,
  change,
}: {
  /** the tablist's name for a screen reader, in the app's language */
  label: string;
  /** what `change` reports: stable ids, whatever language the tabs are written in */
  values: readonly string[];
  /** the words on the tabs, by value */
  labels: Readonly<Record<string, string>>;
  value: string;
  change: (v: string) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const idx = values.indexOf(value);
  const idxRef = useRef(idx);
  const prev = useRef(-1);
  const sim = useRef({ x: 0, w: 0, y: 0, vx: 0, vw: 0, vy: 0, tx: 0, tw: 0, raf: 0, last: 0 });
  idxRef.current = idx;
  const write = () => {
    const s = sim.current;
    const bar = barRef.current;
    if (!bar) return;
    bar.style.width = `${s.w}px`;
    bar.style.transform = `translate(${s.x}px, ${s.y}px) scaleX(${1 + Math.min(0.45, Math.abs(s.vx) / 2600)})`;
  };
  const targetOf = (i: number) => {
    const tab = listRef.current?.querySelectorAll<HTMLElement>('[role=tab]')[Math.max(0, i)];
    return tab ? { x: tab.offsetLeft, w: tab.offsetWidth, tab } : null;
  };
  const seat = () => {
    const s = sim.current;
    const t = targetOf(idxRef.current);
    if (!t) return;
    cancelAnimationFrame(s.raf);
    Object.assign(s, {
      x: t.x,
      w: t.w,
      tx: t.x,
      tw: t.w,
      y: 0,
      vx: 0,
      vw: 0,
      vy: 0,
      raf: 0,
      last: 0,
    });
    write();
  };
  useLayoutEffect(() => {
    const s = sim.current;
    const t = targetOf(idx);
    if (!t) return;
    if (prev.current < 0 || reducedMotion()) seat();
    else if (prev.current !== idx) {
      s.tx = t.x;
      s.tw = t.w;
      if (idx < prev.current) {
        s.vx -= Math.abs(t.x - s.x) * 2.2;
        s.vy -= 30;
      }
      const k = 380,
        c = 2 * 0.72 * Math.sqrt(k),
        ky = 900,
        cy = 2 * 0.5 * Math.sqrt(ky);
      const t0 = performance.now();
      const step = (now: number) => {
        const dt = s.last ? Math.min(0.05, (now - s.last) / 1000) : 1 / 60;
        s.last = now;
        // forced-settle deadline: a throttled tab can never strand the carriage mid-rail
        if (now - t0 > 900) {
          Object.assign(s, { x: s.tx, w: s.tw, y: 0, vx: 0, vw: 0, vy: 0, raf: 0, last: 0 });
          write();
          return;
        }
        s.vx += (-k * (s.x - s.tx) - c * s.vx) * dt;
        s.x += s.vx * dt;
        s.vw += (-k * (s.w - s.tw) - c * s.vw) * dt;
        s.w += s.vw * dt;
        s.vy += (-ky * s.y - cy * s.vy) * dt;
        s.y += s.vy * dt;
        if (
          Math.abs(s.x - s.tx) < 0.1 &&
          Math.abs(s.w - s.tw) < 0.1 &&
          Math.abs(s.vx) + Math.abs(s.vw) + Math.abs(s.vy) < 2 &&
          Math.abs(s.y) < 0.05
        ) {
          Object.assign(s, { x: s.tx, w: s.tw, y: 0, vx: 0, vw: 0, vy: 0, raf: 0, last: 0 });
          write();
          return;
        }
        write();
        s.raf = requestAnimationFrame(step);
      };
      if (!s.raf) s.raf = requestAnimationFrame(step);
      t.tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
    prev.current = idx;
  }, [idx, values.join('|')]);
  // a language change rewrites the words, so the tabs change width under a carriage that
  // has not moved: seat it on the new ones before paint
  const words = values.map((v) => labels[v] ?? v).join('|');
  useLayoutEffect(() => {
    seat();
  }, [words]);
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const ro = new ResizeObserver(seat);
    ro.observe(list);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(sim.current.raf);
      sim.current.raf = 0;
    };
  }, []);
  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      className="relative flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      onKeyDown={(e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const i =
          (values.indexOf(value) + (e.key === 'ArrowRight' ? 1 : -1) + values.length) %
          values.length;
        change(values[i]!);
        e.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')[i]?.focus();
      }}
    >
      {values.map((v) => (
        <Button
          key={v}
          role="tab"
          aria-selected={value === v}
          tabIndex={value === v ? 0 : -1}
          onClick={() => change(v)}
          // tabs are text on a rail: no fill on hover or press (the carriage is
          // the selection), an inset rounded ring for keyboard focus
          className={cn(
            'mb-px rounded-md px-2.5 hover:bg-transparent focus-visible:ring-inset focus-visible:ring-offset-0 active:scale-100',
            value === v ? 'text-accent hover:text-accent' : 'hover:text-ink',
          )}
        >
          {labels[v] ?? v}
        </Button>
      ))}
      <span
        ref={barRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-0.5 w-0 rounded-full bg-action"
      />
    </div>
  );
}
