import { describe, expect, it } from 'vitest';
import { exportFileName, meetingToMarkdown } from './export';
import { createSampleWorkspace } from './fixtures';
import {
  firstName,
  formatDate,
  formatDuration,
  formatMeetingDate,
  formatTime,
  languageName,
} from './format';
import { SPEECH_LANGUAGES } from './schemas';

const NOW = new Date('2026-12-02T10:00:00');
// Intl writes a narrow no-break space before AM/PM in newer ICU versions; the words are what matter
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('format', () => {
  it('writes durations in minutes, then hours and minutes', () => {
    expect(formatDuration(0, 'en')).toBe('0 min');
    expect(formatDuration(42, 'en')).toBe('42 min');
    expect(formatDuration(60, 'en')).toBe('1 h');
    expect(formatDuration(160, 'en')).toBe('2 h 40 min');
  });

  it('writes durations in Vietnamese units', () => {
    expect(formatDuration(42, 'vi')).toBe('42 phút');
    expect(formatDuration(60, 'vi')).toBe('1 giờ');
    expect(formatDuration(160, 'vi')).toBe('2 giờ 40 phút');
  });

  it('formats transcript times as mm:ss, and hh:mm:ss from an hour up', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(154)).toBe('02:34');
    expect(formatTime(3599)).toBe('59:59');
    expect(formatTime(3725)).toBe('01:02:05');
  });

  it('labels meeting dates relative to now', () => {
    expect(formatMeetingDate('2026-12-02T02:00:00.000Z', 'en', NOW)).toMatch(/^Today, /);
    expect(plain(formatMeetingDate(new Date('2026-12-01T14:00:00').toISOString(), 'en', NOW))).toBe(
      'Yesterday, 2:00 PM',
    );
    expect(plain(formatMeetingDate(new Date('2026-11-25T15:30:00').toISOString(), 'en', NOW))).toBe(
      'Nov 25, 3:30 PM',
    );
  });

  it('labels meeting dates in Vietnamese, with a 24-hour clock', () => {
    const at = (iso: string) => new Date(iso).toISOString();
    expect(formatMeetingDate(at('2026-12-02T09:05:00'), 'vi', NOW)).toBe('Hôm nay, 9:05');
    expect(formatMeetingDate(at('2026-12-01T14:00:00'), 'vi', NOW)).toBe('Hôm qua, 14:00');
    expect(formatMeetingDate(at('2026-11-25T15:30:00'), 'vi', NOW)).toBe('25 thg 11, 15:30');
  });

  it('names the day and the date in each language', () => {
    expect(formatDate(NOW, 'en', 'weekday')).toBe('Wednesday');
    expect(formatDate(NOW, 'en', 'longDate')).toBe('December 2');
    expect(formatDate(NOW, 'vi', 'weekday')).toBe('Thứ Tư');
    expect(formatDate(NOW, 'vi', 'longDate')).toBe('2 tháng 12');
  });

  it('keeps the first name', () => {
    expect(firstName('Duong Nguyen')).toBe('Duong');
  });
});

describe('export', () => {
  const doc = createSampleWorkspace(NOW);
  const meeting = doc.meetings[0]!;

  it('writes a cited Markdown document', () => {
    const md = meetingToMarkdown(meeting, doc.summaries[0]!, doc.segments, 'en');
    expect(md).toContain('# Product strategy & roadmap');
    expect(md).toContain('## Summary');
    expect(md).toContain('## Transcript');
    expect(md).toContain('**02:34 · Duong Nguyen**');
    expect(exportFileName(meeting)).toBe('product-strategy-roadmap.md');
    expect(exportFileName({ ...meeting, title: 'Họp sản phẩm' })).toBe('hop-san-pham.md');
  });

  it('writes the document’s own words in Vietnamese', () => {
    const md = meetingToMarkdown(meeting, null, [], 'vi');
    expect(md).toContain('## Tóm tắt');
    expect(md).toContain('## Bản chép lời');
    expect(md).toContain('_Chưa có bản tóm tắt._');
    expect(md).toContain('48 phút');
  });

  it('names the unidentified speaker in the document’s language', () => {
    const lines = [
      { meetingId: meeting.id, speaker: 'Speaker', startSeconds: 5, text: 'Xin chào' },
    ];
    expect(meetingToMarkdown(meeting, null, lines, 'en')).toContain('**00:05 · Speaker**');
    expect(meetingToMarkdown(meeting, null, lines, 'vi')).toContain('**00:05 · Người nói**');
  });
});

describe('languageName', () => {
  it('names a language in the language in use', () => {
    expect(languageName('vi', 'en')).toBe('Vietnamese');
    expect(languageName('en', 'vi')).toBe('Tiếng Anh');
    expect(languageName('ja', 'vi')).toBe('Tiếng Nhật');
  });

  it('knows every language a transcript can be made in', () => {
    const unnamed = SPEECH_LANGUAGES.flatMap((code) =>
      (['en', 'vi'] as const)
        .filter((locale) => {
          const name = languageName(code, locale);
          return name === code || name[0] !== name[0]?.toLocaleUpperCase();
        })
        .map((locale) => `${code} in ${locale}`),
    );
    expect(unnamed).toEqual([]);
  });

  it('gives back a code Intl cannot name', () => {
    expect(languageName('auto', 'en')).toBe('auto');
    expect(languageName('', 'en')).toBe('');
  });
});
