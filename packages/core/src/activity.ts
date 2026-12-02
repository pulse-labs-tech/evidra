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
    history = () => 0,
  }: {
    weeks?: number;
    now?: Date;
    /** meetings recorded before this workspace's data, per ISO date */
    history?: (date: string) => number;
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
    const value = date > today ? 0 : (counts.get(date) ?? 0) + history(date);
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

/**
 * Deterministic sample history for the demo workspace: a few meetings on
 * weekdays, rarely on weekends, the same on every reload.
 */
export function sampleHistory(date: string) {
  let h = 2166136261;
  for (const ch of date) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const r = ((h >>> 0) % 1000) / 1000;
  const weekday = new Date(`${date}T12:00:00`).getDay();
  if (weekday === 0 || weekday === 6) return r > 0.9 ? 1 : 0;
  return r < 0.15 ? 0 : Math.round(r * 5);
}
