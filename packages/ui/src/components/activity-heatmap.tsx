// Activity heatmap — ns-ui `heatmap-calendar-tide` (TideLedger), on Evidra
// tokens. One column per week, one row per weekday; depth is a single-hue
// ramp mixed at runtime from the action colour into the surface (steps 18 /
// 34 / 52 / 74 / 100%), so light and dark re-step themselves. A day with
// nothing is border-coloured "slack", never step 0. No ambient motion: the
// hovered/focused cell lifts ×1.35 over 150ms ease-out with a two-ring
// highlight. Roving tabindex; arrows move by a week (←/→) or a day (↑/↓).
// Evidra changes: the number of weeks fits the container (up to `maxWeeks`),
// and the highlight is pure CSS with one delegated listener on the grid, so
// moving the pointer re-renders only the caption, never the 182 cells.

import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cn } from '../lib/cn';

export type ActivityDay = { date: string; value: number };

const STEPS = [18, 34, 52, 74, 100];
const SLACK = 'color-mix(in oklab, var(--color-line) 70%, var(--color-surface))';
const depth = (step: number) =>
  `color-mix(in oklab, var(--color-action) ${STEPS[step]}%, var(--color-surface))`;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_LABEL_WIDTH = 16;
const ARROWS: Record<string, number> = { ArrowRight: 7, ArrowLeft: -7, ArrowDown: 1, ArrowUp: -1 };
const defaultDescribe = (day: ActivityDay) => `${day.date} · ${day.value}`;

/** The day index a pointer/focus event landed on, from the cell's data-i. */
const indexOf = (target: EventTarget) => {
  const i = (target as HTMLElement).dataset?.['i'];
  return i === undefined ? null : Number(i);
};

export function ActivityHeatmap({
  data,
  maxWeeks = 26,
  minWeeks = 8,
  cell = 13,
  gap = 3,
  label = 'Activity',
  describe = defaultDescribe,
  onSelect,
  className = '',
}: {
  /** one entry per day, oldest first, starting on a Monday */
  data: ActivityDay[];
  maxWeeks?: number;
  minWeeks?: number;
  cell?: number;
  gap?: number;
  /** caption above the grid; also the grid's accessible name */
  label?: string;
  /** readout and accessible label for one day */
  describe?: (day: ActivityDay) => string;
  onSelect?: (day: ActivityDay) => void;
  className?: string;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [weeks, setWeeks] = useState(maxWeeks);
  const [active, setActive] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current?.parentElement;
    if (!root) return;
    const fit = () => {
      const style = getComputedStyle(root);
      const inner =
        root.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const room = Math.floor((inner - DAY_LABEL_WIDTH - 8 + gap) / (cell + gap));
      setWeeks(Math.max(minWeeks, Math.min(maxWeeks, room)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(root);
    return () => ro.disconnect();
  }, [cell, gap, maxWeeks, minWeeks]);

  // column-major (week * 7 + weekday) — the DOM order — so arrows are arithmetic
  const cells = useMemo(() => data.slice(-(weeks * 7)), [data, weeks]);
  const max = useMemo(() => Math.max(1, ...cells.map((c) => c.value)), [cells]);
  const focusIndex = Math.min(cursor ?? cells.length - 1, cells.length - 1);
  const shown = active !== null ? cells[active] : null;

  return (
    <figure ref={rootRef} className={cn('inline-flex flex-col gap-3', className)}>
      <figcaption className="flex items-baseline justify-between gap-6 font-mono text-[11px] uppercase tracking-[0.18em] text-secondary">
        <span>{label}</span>
        <span className="tabular-nums text-ink/80" aria-live="polite">
          {shown ? describe(shown) : `peak ${max}`}
        </span>
      </figcaption>

      <div className="flex gap-2">
        <div
          className="grid shrink-0 text-secondary"
          style={{
            gridTemplateRows: `repeat(7, ${cell}px)`,
            rowGap: gap,
            width: DAY_LABEL_WIDTH - 8,
          }}
          aria-hidden="true"
        >
          {DAYS.map((d, i) => (
            <span key={d} style={{ fontSize: 9, lineHeight: `${cell}px` }}>
              {i % 2 === 0 ? d[0] : ''}
            </span>
          ))}
        </div>

        <div
          ref={gridRef}
          role="grid"
          aria-label={label}
          className="grid"
          style={{
            gridTemplateRows: `repeat(7, ${cell}px)`,
            gridAutoFlow: 'column',
            gridAutoColumns: `${cell}px`,
            gap,
          }}
          onPointerOver={(e) => setActive(indexOf(e.target))}
          onPointerLeave={() => setActive(null)}
          onFocus={(e) => {
            const i = indexOf(e.target);
            setCursor(i);
            setActive(i);
          }}
          onBlur={() => setActive(null)}
          onClick={(e) => {
            const i = indexOf(e.target);
            const day = i === null ? undefined : cells[i];
            if (day) onSelect?.(day);
          }}
          onKeyDown={(e) => {
            const delta = ARROWS[e.key];
            if (!delta) return;
            e.preventDefault();
            const next = Math.min(cells.length - 1, Math.max(0, focusIndex + delta));
            (gridRef.current?.children[next] as HTMLElement | undefined)?.focus();
          }}
        >
          <Cells cells={cells} max={max} focusIndex={focusIndex} describe={describe} />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-secondary"
      >
        <span>less</span>
        <span className="h-[10px] w-[10px] rounded-[2px]" style={{ background: SLACK }} />
        {STEPS.map((_, i) => (
          <span
            key={i}
            className="h-[10px] w-[10px] rounded-[2px]"
            style={{ background: depth(i) }}
          />
        ))}
        <span>more</span>
      </div>
    </figure>
  );
}

// The cells only re-render when the data, the scale or the tab stop change.
const Cells = memo(function Cells({
  cells,
  max,
  focusIndex,
  describe,
}: {
  cells: ActivityDay[];
  max: number;
  focusIndex: number;
  describe: (day: ActivityDay) => string;
}) {
  const stepOf = (value: number) =>
    value <= 0 ? -1 : Math.min(STEPS.length - 1, Math.floor((value / max) * STEPS.length));
  return cells.map((c, i) => {
    const step = stepOf(c.value);
    return (
      <button
        key={c.date}
        type="button"
        role="gridcell"
        data-i={i}
        tabIndex={i === focusIndex ? 0 : -1}
        aria-label={describe(c)}
        className="rounded-[2px] outline-none transition-[scale,box-shadow] duration-150 ease-out hover:scale-[1.35] hover:shadow-[0_0_0_2px_var(--color-surface),0_0_0_3px_var(--color-action)] focus-visible:scale-[1.35] focus-visible:shadow-[0_0_0_2px_var(--color-surface),0_0_0_3px_var(--color-action)] motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:focus-visible:scale-100"
        style={{ background: step < 0 ? SLACK : depth(step) }}
      />
    );
  });
});
