// Meetings per day for the activity heatmap: whole weeks (Monday → Sunday)
// ending with the current week, so each column is one calendar week.

import type { Meeting } from './schemas';

export type DayActivity = { date: string; value: number };

const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Monday 00:00 of the week `now` falls in (local time). */
const weekStart = (now: Date) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
};

export function dailyActivity(
  meetings: Pick<Meeting, 'startedAt'>[],
  {
    weeks = 26,
    now = new Date(),
  }: {
    weeks?: number;
    now?: Date;
  } = {},
): DayActivity[] {
  const counts = new Map<string, number>();
  for (const m of meetings) {
    const key = isoDate(new Date(m.startedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const today = isoDate(now);
  const first = weekStart(now);
  first.setDate(first.getDate() - (weeks - 1) * 7);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(first);
    d.setDate(first.getDate() + i);
    const date = isoDate(d);
    // days after today have nothing yet
    const value = date > today ? 0 : (counts.get(date) ?? 0);
    return { date, value };
  });
}

/** Totals per calendar week from `dailyActivity` output; `date` is the Monday. */
export function weeklyActivity(days: DayActivity[]): DayActivity[] {
  const weeks: DayActivity[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const week = days.slice(i, i + 7);
    weeks.push({ date: week[0]!.date, value: week.reduce((sum, d) => sum + d.value, 0) });
  }
  return weeks;
}

/**
 * This week so far against the same weekdays of last week, so a week in
 * progress is never compared with a finished one.
 */
export function weekToDate(days: DayActivity[], now = new Date()) {
  const today = isoDate(now);
  const week = days.slice(-7);
  const elapsed = week.filter((d) => d.date <= today).length;
  const sum = (ds: DayActivity[]) => ds.reduce((total, d) => total + d.value, 0);
  return {
    current: sum(week.slice(0, elapsed)),
    previous: sum(days.slice(-14, -7).slice(0, elapsed)),
  };
}

/** Meetings that started this week (Monday 00:00, local time, up to now) and how long they ran. */
export function thisWeek(
  meetings: Pick<Meeting, 'startedAt' | 'durationMinutes'>[],
  now = new Date(),
) {
  const from = weekStart(now).getTime();
  const to = now.getTime();
  let count = 0;
  let minutes = 0;
  for (const m of meetings) {
    const at = Date.parse(m.startedAt);
    if (at < from || at > to) continue;
    count++;
    minutes += m.durationMinutes;
  }
  return { count, minutes };
}

export type MonthTotal = { count: number; minutes: number };

/** Meetings and minutes in each month (January → December, local time) of that year. */
export function monthlyActivity(
  meetings: Pick<Meeting, 'startedAt' | 'durationMinutes'>[],
  year: number,
): MonthTotal[] {
  const months = Array.from({ length: 12 }, (): MonthTotal => ({ count: 0, minutes: 0 }));
  for (const m of meetings) {
    const at = new Date(m.startedAt);
    if (at.getFullYear() !== year) continue;
    const month = months[at.getMonth()]!;
    month.count++;
    month.minutes += m.durationMinutes;
  }
  return months;
}

/** The years that have meetings, newest first; always includes the current one. */
export function meetingYears(meetings: Pick<Meeting, 'startedAt'>[], now = new Date()): number[] {
  const years = new Set([now.getFullYear()]);
  for (const m of meetings) years.add(new Date(m.startedAt).getFullYear());
  return [...years].sort((a, b) => b - a);
}
