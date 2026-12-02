// Activity spark — ns-ui `stat-row-baseline-spark` (StatTileRow), on Evidra
// tokens. A figure with its receipts: the headline number, a delta that always
// says what it is measured against, and the series it came from drawn
// underneath. ns-ui reveals the baseline guide on hover/focus over 150ms;
// here that guide scrubs every point.
// Evidra changes: one large tile instead of a row, and colour carries the
// trend: the line runs --color-ai → --color-action, the area fades out of the
// action colour, the peak is marked in the AI violet and the latest point
// pulses. The line is a monotone curve (never overshoots a real count) that
// draws itself in over 900ms ease-out-expo on mount. Pointer or ←/→ scrubs a
// point with a dashed guide and a value pill; Home/End jump. The delta chip
// stays in the action tint, never green/red: more meetings is not good or bad
// news by itself.

import { useId, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';

export type SparkPoint = { key: string; label: string; value: number };

const CHART_H = 116;
const AXIS_H = 18;
const PAD_TOP = 22;
const PAD_X = 14;

const defaultDescribe = (p: SparkPoint) => `${p.label} · ${p.value}`;

/** Monotone cubic path (Fritsch–Carlson): smooth, and never above or below
 *  the values it passes through. */
function monotonePath(xs: number[], ys: number[]) {
  const n = xs.length;
  if (n === 0) return '';
  let d = `M${xs[0]},${ys[0]}`;
  if (n === 1) return d;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = xs[i + 1]! - xs[i]!;
    m[i] = (ys[i + 1]! - ys[i]!) / dx[i]!;
  }
  const t: number[] = [m[0]!];
  for (let i = 1; i < n - 1; i++) {
    const a = m[i - 1]!;
    const b = m[i]!;
    const w1 = 2 * dx[i]! + dx[i - 1]!;
    const w2 = dx[i]! + 2 * dx[i - 1]!;
    t[i] = a * b <= 0 ? 0 : (w1 + w2) / (w1 / a + w2 / b);
  }
  t[n - 1] = m[n - 2]!;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i]! / 3;
    d += ` C${xs[i]! + h},${ys[i]! + t[i]! * h} ${xs[i + 1]! - h},${ys[i + 1]! - t[i + 1]! * h} ${xs[i + 1]},${ys[i + 1]}`;
  }
  return d;
}

export function ActivitySpark({
  data,
  value,
  unit,
  delta,
  label = 'Activity',
  maxPoints = 16,
  describe = defaultDescribe,
  onSelect,
  className,
}: {
  /** the series, oldest first; `label` prints on the axis under its point (may be empty) */
  data: SparkPoint[];
  /** the headline figure */
  value: number;
  /** words after the figure, e.g. "meetings this week" */
  unit: string;
  /** change in the figure and what it is measured against */
  delta?: { value: number; against: string };
  /** caption above the chart; also its accessible name */
  label?: string;
  maxPoints?: number;
  /** readout and accessible text for one point */
  describe?: (point: SparkPoint) => string;
  onSelect?: (point: SparkPoint) => void;
  className?: string;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const areaRef = useRef<SVGPathElement>(null);
  const drawnRef = useRef(false);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const uid = `spark-${useId().replace(/[^\w-]/g, '')}`;

  useLayoutEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const fit = () => setWidth(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const points = data.slice(-maxPoints);
  const n = points.length;
  const max = Math.max(1, ...points.map((p) => p.value));
  // like ns-ui, the spark spans the series' own range (with a little floor)
  // so week-to-week movement is visible; the axis is unlabeled on purpose
  const min = Math.min(...points.map((p) => p.value));
  const lo = Math.max(0, min - (max - min) * 0.35);
  const peak = points.reduce((best, p, i) => (p.value > points[best]!.value ? i : best), 0);
  const last = n - 1;
  const step = n > 1 ? (width - PAD_X * 2) / (n - 1) : 0;
  const xs = points.map((_, i) => (n > 1 ? PAD_X + i * step : width / 2));
  const ys = points.map(
    (p) => PAD_TOP + (CHART_H - PAD_TOP) * (1 - (p.value - lo) / (max - lo || 1)),
  );
  const line = monotonePath(xs, ys);
  const area = n > 0 ? `${line} L${xs[last]},${CHART_H} L${xs[0]},${CHART_H} Z` : '';
  const shown = active !== null ? points[active] : undefined;

  // draw the line in once, the first time there is a width to draw it at
  useLayoutEffect(() => {
    if (drawnRef.current || width === 0 || reducedMotion()) return;
    drawnRef.current = true;
    lineRef.current?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration: 900,
      easing: EASE_OUT_EXPO,
    });
    areaRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 700,
      delay: 250,
      easing: EASE_OUT_EXPO,
      fill: 'backwards',
    });
  }, [width]);

  const indexAt = (clientX: number) => {
    const rect = chartRef.current?.getBoundingClientRect();
    if (!rect || n === 0) return null;
    if (n === 1) return 0;
    return Math.max(0, Math.min(last, Math.round((clientX - rect.left - PAD_X) / step)));
  };

  const arrow = !delta || delta.value === 0 ? '' : delta.value > 0 ? '▲' : '▼';

  return (
    <figure className={cn('flex w-full flex-col gap-3', className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="flex items-baseline gap-2">
          <span className="font-mono text-3xl font-medium tracking-tight text-ink">{value}</span>
          <span className="text-sm text-secondary">{unit}</span>
        </p>
        {delta && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-action-subtle px-2.5 py-1 font-mono text-[11px] tabular-nums text-action">
            {delta.value === 0 ? (
              'no change'
            ) : (
              <>
                <span aria-hidden="true">{arrow}</span>
                <span className="sr-only">{delta.value > 0 ? 'up' : 'down'}</span>
                {Math.abs(delta.value)}
              </>
            )}
            <span className="text-secondary">vs {delta.against}</span>
          </span>
        )}
      </div>

      <figcaption className="flex items-baseline justify-between gap-6 font-mono text-[11px] uppercase tracking-[0.18em] text-secondary">
        <span>{label}</span>
        <span className="tabular-nums text-ink/80" aria-live="polite">
          {shown ? describe(shown) : `peak ${max}`}
        </span>
      </figcaption>

      <div
        ref={chartRef}
        tabIndex={0}
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, last)}
        aria-valuenow={active ?? last}
        aria-valuetext={points[active ?? last] ? describe(points[active ?? last]!) : undefined}
        className="relative cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus"
        style={{ height: CHART_H + AXIS_H }}
        onPointerMove={(e) => setActive(indexAt(e.clientX))}
        onPointerLeave={() => setActive(null)}
        onFocus={() => setActive((a) => a ?? last)}
        onBlur={() => setActive(null)}
        onClick={(e) => {
          const i = indexAt(e.clientX) ?? active;
          if (i !== null && points[i]) onSelect?.(points[i]);
        }}
        onKeyDown={(e) => {
          const from = active ?? last;
          const to =
            e.key === 'ArrowLeft'
              ? from - 1
              : e.key === 'ArrowRight'
                ? from + 1
                : e.key === 'Home'
                  ? 0
                  : e.key === 'End'
                    ? last
                    : null;
          if (to !== null) {
            e.preventDefault();
            setActive(Math.max(0, Math.min(last, to)));
          } else if ((e.key === 'Enter' || e.key === ' ') && points[from]) {
            e.preventDefault();
            onSelect?.(points[from]);
          }
        }}
      >
        {width > 0 && n > 0 && (
          <svg
            aria-hidden="true"
            width={width}
            height={CHART_H + AXIS_H}
            className="block overflow-visible"
          >
            <defs>
              <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: 'var(--color-action)', stopOpacity: 0.42 }} />
                <stop offset="100%" style={{ stopColor: 'var(--color-action)', stopOpacity: 0 }} />
              </linearGradient>
              <linearGradient
                id={`${uid}-line`}
                gradientUnits="userSpaceOnUse"
                x1={PAD_X}
                y1="0"
                x2={width - PAD_X}
                y2="0"
              >
                <stop offset="0%" style={{ stopColor: 'var(--color-ai)' }} />
                <stop offset="100%" style={{ stopColor: 'var(--color-action)' }} />
              </linearGradient>
            </defs>

            {[0, 0.5].map((f) => {
              const y = Math.round(PAD_TOP + (CHART_H - PAD_TOP) * f) + 0.5;
              return (
                <line
                  key={f}
                  x1={0}
                  x2={width}
                  y1={y}
                  y2={y}
                  strokeDasharray="2 4"
                  style={{ stroke: 'var(--color-line)' }}
                />
              );
            })}
            <line
              x1={0}
              x2={width}
              y1={CHART_H + 0.5}
              y2={CHART_H + 0.5}
              style={{ stroke: 'var(--color-line)' }}
            />

            <path ref={areaRef} d={area} fill={`url(#${uid}-area)`} />
            <path
              ref={lineRef}
              d={line}
              pathLength={1}
              strokeDasharray="1"
              fill="none"
              stroke={`url(#${uid}-line)`}
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* peak, in the AI violet */}
            {peak !== last && (
              <g>
                <circle
                  cx={xs[peak]}
                  cy={ys[peak]}
                  r={3.5}
                  strokeWidth={2}
                  style={{ fill: 'var(--color-ai)', stroke: 'var(--color-surface)' }}
                />
                <text
                  x={xs[peak]}
                  y={ys[peak]! - 9}
                  textAnchor="middle"
                  className="font-mono text-[10px] font-medium"
                  style={{ fill: 'var(--color-ai)' }}
                >
                  {points[peak]!.value}
                </text>
              </g>
            )}

            {/* hover guide */}
            {active !== null && (
              <line
                x1={xs[active]}
                x2={xs[active]}
                y1={ys[active]}
                y2={CHART_H}
                strokeDasharray="2 3"
                style={{ stroke: 'var(--color-action)' }}
              />
            )}

            {/* latest point, pulsing */}
            <circle
              cx={xs[last]}
              cy={ys[last]}
              r={4}
              className="origin-center opacity-40 [transform-box:fill-box] motion-safe:animate-ping"
              style={{ fill: 'var(--color-action)' }}
            />
            <circle
              cx={xs[last]}
              cy={ys[last]}
              r={4}
              strokeWidth={2}
              style={{ fill: 'var(--color-action)', stroke: 'var(--color-surface)' }}
            />

            {active !== null && active !== last && (
              <circle
                cx={xs[active]}
                cy={ys[active]}
                r={4.5}
                strokeWidth={2}
                style={{ fill: 'var(--color-surface)', stroke: 'var(--color-action)' }}
              />
            )}

            {points.map((p, i) =>
              p.label ? (
                <text
                  key={p.key}
                  x={xs[i]}
                  y={CHART_H + AXIS_H - 4}
                  textAnchor="middle"
                  className="font-mono text-[9px] tracking-wider"
                  style={{ fill: 'var(--color-secondary)' }}
                >
                  {p.label}
                </text>
              ) : null,
            )}
          </svg>
        )}

        {shown && active !== null && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-surface shadow-sm"
            style={{
              left: Math.max(16, Math.min(width - 16, xs[active]!)),
              top: Math.max(0, ys[active]! - 30),
            }}
          >
            {shown.value}
          </span>
        )}
      </div>
    </figure>
  );
}
