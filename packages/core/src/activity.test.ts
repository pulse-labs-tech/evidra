import { describe, expect, it } from 'vitest';
import {
  dailyActivity,
  meetingYears,
  monthlyActivity,
  thisWeek,
  weeklyActivity,
  weekToDate,
} from './activity';

// Wednesday
const NOW = new Date('2026-12-02T15:00:00');

describe('dailyActivity', () => {
  it('returns whole Monday→Sunday weeks ending with the current week', () => {
    const days = dailyActivity([], { weeks: 2, now: NOW });
    expect(days).toHaveLength(14);
    expect(days[0]!.date).toBe('2026-11-23');
    expect(days.at(-1)!.date).toBe('2026-12-06');
  });

  it('counts meetings by local day and leaves future days empty', () => {
    const at = (s: string) => ({ startedAt: new Date(s).toISOString() });
    const days = dailyActivity(
      [at('2026-12-02T09:00:00'), at('2026-12-02T14:00:00'), at('2026-12-01T10:00:00')],
      { weeks: 1, now: NOW },
    );
    const byDate = Object.fromEntries(days.map((d) => [d.date, d.value]));
    expect(byDate['2026-12-01']).toBe(1);
    expect(byDate['2026-12-02']).toBe(2);
    expect(byDate['2026-12-03']).toBe(0);
  });

  it('sums each Monday→Sunday week', () => {
    const at = (s: string) => ({ startedAt: new Date(s).toISOString() });
    const days = dailyActivity(
      [at('2026-11-24T09:00:00'), at('2026-12-01T09:00:00'), at('2026-12-02T09:00:00')],
      {
        weeks: 2,
        now: NOW,
      },
    );
    expect(weeklyActivity(days)).toEqual([
      { date: '2026-11-23', value: 1 },
      { date: '2026-11-30', value: 2 },
    ]);
  });

  it('compares this week so far with the same weekdays last week', () => {
    const at = (s: string) => ({ startedAt: new Date(s).toISOString() });
    const days = dailyActivity(
      [
        at('2026-11-24T09:00:00'),
        at('2026-11-25T09:00:00'),
        at('2026-11-27T09:00:00'),
        at('2026-12-01T09:00:00'),
      ],
      { weeks: 2, now: NOW },
    );
    // Mon–Wed of each week: Friday last week is not counted yet
    expect(weekToDate(days, NOW)).toEqual({ current: 1, previous: 2 });
  });
});

const meeting = (s: string, durationMinutes: number) => ({
  startedAt: new Date(s).toISOString(),
  durationMinutes,
});

describe('thisWeek', () => {
  it('counts meetings from Monday 00:00 up to now, with their minutes', () => {
    const week = thisWeek(
      [
        meeting('2026-11-30T00:00:00', 30), // Monday, first minute of the week
        meeting('2026-12-02T09:00:00', 45), // earlier today
        meeting('2026-11-29T23:59:00', 60), // Sunday before: last week
        meeting('2026-12-02T18:00:00', 20), // later today: not started yet
      ],
      NOW,
    );
    expect(week).toEqual({ count: 2, minutes: 75 });
  });

  it('is empty without meetings', () => {
    expect(thisWeek([], NOW)).toEqual({ count: 0, minutes: 0 });
  });
});

describe('monthlyActivity', () => {
  const at = (iso: string, durationMinutes: number) => ({ startedAt: iso, durationMinutes });

  it('totals meetings and minutes per month of the year, January first', () => {
    const months = monthlyActivity(
      [
        at('2026-01-05T10:00:00', 30),
        at('2026-01-20T10:00:00', 15),
        at('2026-12-07T09:00:00', 60),
        at('2025-12-31T09:00:00', 99),
      ],
      2026,
    );
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ count: 2, minutes: 45 });
    expect(months[11]).toEqual({ count: 1, minutes: 60 });
    expect(months.slice(1, 11).every((m) => m.count === 0 && m.minutes === 0)).toBe(true);
  });

  it('is twelve empty months when nothing happened that year', () => {
    expect(monthlyActivity([], 2026).every((m) => m.count === 0)).toBe(true);
  });
});

describe('meetingYears', () => {
  it('lists the years with meetings, newest first, and always the current one', () => {
    const now = new Date(2026, 11, 7);
    expect(meetingYears([{ startedAt: '2024-03-01T10:00:00' }], now)).toEqual([2026, 2024]);
    expect(meetingYears([], now)).toEqual([2026]);
  });
});
