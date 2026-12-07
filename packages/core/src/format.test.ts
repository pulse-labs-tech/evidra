import { describe, expect, it } from 'vitest';
import { exportFileName, meetingToMarkdown } from './export';
import { firstName, formatDuration, formatMeetingDate, formatTime, greeting } from './format';
import { createSampleWorkspace } from './fixtures';

const NOW = new Date('2026-12-02T10:00:00');

describe('format', () => {
  it('writes durations in minutes, then hours and minutes', () => {
    expect(formatDuration(0)).toBe('0 min');
    expect(formatDuration(42)).toBe('42 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(160)).toBe('2 h 40 min');
  });

  it('formats transcript times as mm:ss', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(154)).toBe('02:34');
    expect(formatTime(3725)).toBe('62:05');
  });

  it('labels meeting dates relative to now', () => {
    expect(formatMeetingDate('2026-12-02T02:00:00.000Z', NOW)).toMatch(/^Today, /);
    expect(formatMeetingDate(new Date('2026-12-01T14:00:00').toISOString(), NOW)).toBe(
      'Yesterday, 2:00 PM',
    );
    expect(formatMeetingDate(new Date('2026-11-25T15:30:00').toISOString(), NOW)).toBe(
      'Nov 25, 3:30 PM',
    );
  });

  it('greets by local hour', () => {
    expect(greeting(new Date('2026-12-02T08:00:00'))).toBe('Good morning');
    expect(greeting(new Date('2026-12-02T20:00:00'))).toBe('Good evening');
    expect(firstName('Duong Nguyen')).toBe('Duong');
  });
});

describe('export', () => {
  it('writes a cited Markdown document', () => {
    const doc = createSampleWorkspace(NOW);
    const meeting = doc.meetings[0]!;
    const md = meetingToMarkdown(meeting, doc.summaries[0]!, doc.segments);
    expect(md).toContain('# Product strategy & roadmap');
    expect(md).toContain('**02:34 · Duong Nguyen**');
    expect(exportFileName(meeting)).toBe('product-strategy-roadmap.md');
    expect(exportFileName({ ...meeting, title: 'Họp sản phẩm' })).toBe('hop-san-pham.md');
  });
});
