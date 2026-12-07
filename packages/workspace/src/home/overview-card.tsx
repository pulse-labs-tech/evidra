// "Overview": the meetings of a year as twelve bars, January to December, and
// the three numbers that sum them up. Real data only; the bars are the one
// place the chart series colour (the accent) is spent on Home.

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
        <div
          aria-hidden="true"
          className="flex h-52 flex-col-reverse justify-between text-right font-mono text-xs tabular-nums text-secondary"
        >
          {Array.from({ length: TICKS + 1 }, (_, i) => (
            <span key={i} className="leading-none">
              {(top / TICKS) * i}
            </span>
          ))}
        </div>
        <div className="@container min-w-0 flex-1">
          <ol aria-label={t.chartLabel(year)} className="relative flex h-52 items-end gap-1.5">
            {/* the grid lines sit behind the bars */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col-reverse justify-between"
            >
              {Array.from({ length: TICKS + 1 }, (_, i) => (
                <span key={i} className="block border-t border-line" />
              ))}
            </span>
            {months.map((m, i) => (
              <li
                key={i}
                className="group relative flex h-full min-w-0 flex-1 items-end justify-center"
              >
                <span className="sr-only">
                  {t.barLabel(monthName.format(new Date(year, i, 1)), m.count)}
                </span>
                <span
                  aria-hidden="true"
                  className="w-full max-w-9 rounded-t-sm bg-accent transition-[height,opacity] duration-300 ease-out group-hover:opacity-80 motion-reduce:transition-none"
                  style={{ height: `${(m.count / top) * 100}%` }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-1 z-10 -translate-y-full rounded-md border border-line bg-surface px-2 py-1 font-mono text-xs tabular-nums text-ink opacity-0 shadow-menu transition-opacity duration-150 group-hover:opacity-100 motion-reduce:transition-none"
                  style={{ top: `${100 - (m.count / top) * 100}%` }}
                >
                  {m.count}
                </span>
              </li>
            ))}
          </ol>
          <div aria-hidden="true" className="mt-2 flex gap-1.5 text-xs text-secondary">
            {months.map((_, i) => (
              <span key={i} className="min-w-0 flex-1 truncate text-center">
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
