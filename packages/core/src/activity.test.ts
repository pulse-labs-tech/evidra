import { describe, expect, it } from 'vitest';
import { dailyActivity, sampleHistory, weeklyActivity, weekToDate } from './activity';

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
      { weeks: 1, now: NOW, history: () => 1 },
    );
    const byDate = Object.fromEntries(days.map((d) => [d.date, d.value]));
    expect(byDate['2026-12-01']).toBe(2);
    expect(byDate['2026-12-02']).toBe(3);
    expect(byDate['2026-12-03']).toBe(0);
  });

  it('sums each Monday→Sunday week', () => {
    const days = dailyActivity([], { weeks: 2, now: NOW, history: () => 1 });
    expect(weeklyActivity(days)).toEqual([
      { date: '2026-11-23', value: 7 },
      // Thu–Sun are still ahead of NOW
      { date: '2026-11-30', value: 3 },
    ]);
  });

  it('compares this week so far with the same weekdays last week', () => {
    const days = dailyActivity([], {
      weeks: 2,
      now: NOW,
      history: (d) => (d < '2026-11-30' ? 2 : 1),
    });
    // Mon–Wed of each week
    expect(weekToDate(days, NOW)).toEqual({ current: 3, previous: 6 });
  });

  it('keeps the sample history stable and quiet on weekends', () => {
    expect(sampleHistory('2026-11-18')).toBe(sampleHistory('2026-11-18'));
    const weekends = ['2026-11-21', '2026-11-22', '2026-11-28', '2026-11-29'].map(sampleHistory);
    expect(Math.max(...weekends)).toBeLessThanOrEqual(1);
  });
});
