// "Overview": the meetings of a year as twelve bars, January to December, and
// the three numbers that sum them up. Real data only; the bars are the one
// place the chart series colour (the accent) is spent on Home.
//
// Drawn after Vercel's dashboard charts and ns-ui's data pieces: slim bars on
// dashed guides, a mono scale, and a hover that is CSS only (the column gets a
// wash, the other bars dim, a surface card tells the month), so moving the
// pointer never re-renders. Bars rise from the baseline when a year is shown.

import {
  type ActionItem,
  doneRate,
  formatDuration,
  INTL_TAGS,
  type Meeting,
  meetingYears,
  monthlyActivity,
} from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { cn, Heading, Panel, Select } from '@evidra/ui';
import { useState } from 'react';
import { homeMessages } from '../messages/home';

const TICKS = 4;
const GUIDES = Array.from({ length: TICKS + 1 }, (_, i) => i);

// A month's name needs more room than its number. The chart is a container, so the labels
// follow the chart's own width (not the screen's); Vietnamese names ("Tháng 12") are longer.
// Written out in full: Tailwind reads class names from the source.
const NARROW = { en: '@md:hidden', vi: '@2xl:hidden' } as const;
const SHORT = { en: 'hidden @md:inline', vi: 'hidden @2xl:inline' } as const;

/** a top for the scale that divides into four whole steps */
const scaleTop = (max: number) => Math.max(TICKS, Math.ceil(max / TICKS) * TICKS);

export function OverviewCard({
  meetings,
  actionItems,
  now,
  className,
}: {
  meetings: Meeting[];
  actionItems: ActionItem[];
  now: Date;
  className?: string;
}) {
  const t = useMessages(homeMessages).overview;
  const locale = useLocale();
  const years = meetingYears(meetings, now);
  const [chosen, setChosen] = useState(now.getFullYear());
  // a year whose meetings were all deleted leaves the list: fall back to the newest
  const year = years.includes(chosen) ? chosen : years[0]!;

  const months = monthlyActivity(meetings, year);
  const top = scaleTop(Math.max(...months.map((m) => m.count)));
  const monthName = new Intl.DateTimeFormat(INTL_TAGS[locale], { month: 'short' });
  // a narrow screen has room for a letter or number, not a name
  const monthNarrow = new Intl.DateTimeFormat(INTL_TAGS[locale], { month: 'narrow' });
  // the tooltip names the month in full: "June 2026"
  const monthLong = new Intl.DateTimeFormat(INTL_TAGS[locale], { month: 'long', year: 'numeric' });

  const inYear = new Set(
    meetings.filter((m) => new Date(m.startedAt).getFullYear() === year).map((m) => m.id),
  );
  const rate = doneRate(actionItems.filter((a) => inYear.has(a.meetingId)));
  const total = months.reduce((sum, m) => sum + m.count, 0);
  const minutes = months.reduce((sum, m) => sum + m.minutes, 0);

  return (
    <Panel className={cn('p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Heading level={2}>{t.title}</Heading>
        <Select
          aria-label={t.yearLabel}
          className="w-28"
          value={String(year)}
          onChange={(e) => setChosen(Number(e.target.value))}
        >
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </Select>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-4 border-b border-line pb-5">
        <Stat label={t.meetings} value={String(total)} />
        <Stat label={t.hours} value={formatDuration(minutes, locale)} />
        <Stat label={t.doneRate} value={rate === null ? '—' : `${rate}%`} />
      </dl>

      <div className="mt-6 flex gap-3">
        {/* the scale: each number centred on its guide; as wide as its longest number */}
        <div
          aria-hidden="true"
          className="relative h-52 shrink-0 font-mono text-[11px] tabular-nums text-secondary"
          style={{ width: `${String(top).length}ch` }}
        >
          {GUIDES.map((i) => (
            <span
              key={i}
              className="absolute right-0 -translate-y-1/2 leading-none"
              style={{ top: `${100 - (i / TICKS) * 100}%` }}
            >
              {(top / TICKS) * i}
            </span>
          ))}
        </div>
        <div className="@container min-w-0 flex-1">
          {/* keyed by year: the bars rise again when another year is chosen */}
          <ol
            key={year}
            aria-label={t.chartLabel(year)}
            className="group/chart relative flex h-52 items-end"
          >
            {/* dashed guides behind the bars, a solid baseline */}
            <span aria-hidden="true" className="pointer-events-none absolute inset-0">
              {GUIDES.map((i) => (
                <span
                  key={i}
                  className={cn(
                    'absolute inset-x-0 border-t',
                    i === 0 ? 'border-line-strong' : 'border-dashed border-line',
                  )}
                  style={{ bottom: `${(i / TICKS) * 100}%` }}
                />
              ))}
            </span>
            {months.map((m, i) => {
              const height = (m.count / top) * 100;
              const month = new Date(year, i, 1);
              return (
                // hover is CSS only: the other bars dim, this column gets a wash and its tooltip
                <li
                  key={i}
                  className="group/bar relative flex h-full min-w-0 flex-1 items-end justify-center px-[3px] transition-opacity duration-200 group-hover/chart:not-hover:opacity-40 @md:px-1.5 motion-reduce:transition-none"
                >
                  <span className="sr-only">{t.barLabel(monthName.format(month), m.count)}</span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-px inset-y-0 rounded-md bg-ink/[0.04] opacity-0 transition-opacity duration-150 group-hover/bar:opacity-100 motion-reduce:transition-none"
                  />
                  <span
                    aria-hidden="true"
                    className="relative w-full max-w-7 origin-bottom animate-bar-rise rounded-t-[4px] bg-accent motion-reduce:animate-none"
                    style={{ height: `${height}%`, animationDelay: `${i * 30}ms` }}
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute z-10 translate-y-1 whitespace-nowrap rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs opacity-0 shadow-menu transition-[opacity,translate] duration-150 ease-out group-hover/bar:translate-y-0 group-hover/bar:opacity-100 motion-reduce:transition-none',
                      // the first and last months open inward, so the card never clips
                      i < 2 ? 'left-0' : i > 9 ? 'right-0' : 'left-1/2 -translate-x-1/2',
                    )}
                    style={{ bottom: `calc(${height}% + 8px)` }}
                  >
                    <span className="block text-secondary">{monthLong.format(month)}</span>
                    <span className="mt-0.5 block font-medium tabular-nums text-ink">
                      {t.count(m.count)}
                      {m.minutes > 0 && ` · ${formatDuration(m.minutes, locale)}`}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
          <div aria-hidden="true" className="mt-2 flex text-xs text-secondary">
            {months.map((_, i) => (
              <span
                key={i}
                className={cn(
                  'min-w-0 flex-1 truncate text-center',
                  year === now.getFullYear() && i === now.getMonth() && 'font-medium text-ink',
                )}
              >
                <span className={NARROW[locale]}>{monthNarrow.format(new Date(year, i, 1))}</span>
                <span className={SHORT[locale]}>{monthName.format(new Date(year, i, 1))}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-xs text-secondary">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums tracking-[-0.02em]">{value}</dd>
    </div>
  );
}
