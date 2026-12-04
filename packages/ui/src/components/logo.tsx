// Logo — the Evidra mark and its lockup. A lowercase "e" drawn as one stroke
// (a ring cut open at the lower right, its crossbar the transcript line) with
// a full stop set in the opening: the same purple full stop as in `evidra.`,
// and the idea of the product, a claim that ends at its source. Coloured only
// by tokens (`action` tile, `on-action` stroke, `on-action-soft` dot), so it
// follows the theme: aubergine in light, violet in dark. The geometry is
// `brand/mark.json`, shared with `pnpm icons`, which draws the static files
// (favicon, desktop and extension icons) from the same numbers.

import { cn } from '../lib/cn';
import mark from '../brand/mark.json';

export function LogoMark({ className }: { className?: string }) {
  const { viewBox, radius, path, strokeWidth, dot } = mark;
  return (
    <svg
      viewBox={`0 0 ${viewBox} ${viewBox}`}
      aria-hidden="true"
      className={cn('h-8 w-8 shrink-0', className)}
    >
      <rect width={viewBox} height={viewBox} rx={radius} className="fill-action" />
      <path
        d={path}
        fill="none"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-on-action"
      />
      <circle cx={dot.cx} cy={dot.cy} r={dot.r} className="fill-on-action-soft" />
    </svg>
  );
}

/** The mark with the wordmark; `wordmark={false}` is the mark alone (the collapsed rail). */
export function Logo({ className, wordmark = true }: { className?: string; wordmark?: boolean }) {
  return (
    <span
      className={cn('flex items-center gap-2.5', className)}
      {...(wordmark ? {} : { role: 'img', 'aria-label': 'Evidra' })}
    >
      <LogoMark />
      {wordmark && (
        <span className="text-xl font-semibold tracking-[-0.04em]">
          evidra<span className="text-accent">.</span>
        </span>
      )}
    </span>
  );
}
