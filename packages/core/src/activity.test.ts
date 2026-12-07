import { describe, expect, it } from 'vitest';
import { dailyActivity, thisWeek, weeklyActivity, weekToDate } from './activity';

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
