// Meeting export: a Markdown document with the summary and the timestamped
// transcript, so every claim can still be traced to its source. The document's
// own words (headings, "no summary yet") follow the language the app is in.

import { formatTime } from './format';
import type { Locale, Localized } from './locale';
import type { Meeting, Segment, Summary } from './schemas';
import { UNIDENTIFIED_SPEAKER } from './transcript';

const WORDS: Localized<{
  minutes: string;
  speaker: string;
  summary: string;
  transcript: string;
  noSummary: string;
  noTranscript: string;
}> = {
  en: {
    minutes: 'min',
    speaker: 'Speaker',
    summary: 'Summary',
    transcript: 'Transcript',
    noSummary: '_No summary yet._',
    noTranscript: '_No transcript yet._',
  },
  vi: {
    minutes: 'phút',
    speaker: 'Người nói',
    summary: 'Tóm tắt',
    transcript: 'Bản chép lời',
    noSummary: '_Chưa có bản tóm tắt._',
    noTranscript: '_Chưa có bản chép lời._',
  },
};

export function meetingToMarkdown(
  meeting: Meeting,
  summary: Summary | null,
  segments: Segment[],
  locale: Locale,
) {
  const words = WORDS[locale];
  const transcript = segments
    .map((s) => {
      const speaker = s.speaker === UNIDENTIFIED_SPEAKER ? words.speaker : s.speaker;
      return `**${formatTime(s.startSeconds)} · ${speaker}**\n${s.text}`;
    })
    .join('\n\n');
  return [
    `# ${meeting.title}`,
    `${meeting.participants.join(', ')} · ${meeting.durationMinutes} ${words.minutes}`,
    `## ${words.summary}`,
    summary?.text ?? words.noSummary,
    `## ${words.transcript}`,
    transcript || words.noTranscript,
  ].join('\n\n');
}

/** "Họp đội Q4" → "hop-doi-q4.md"; a title with no Latin letters or digits → "meeting.md". */
export const exportFileName = (meeting: Meeting) => {
  const slug = meeting.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    // đ has no decomposed form: without this it would be dropped
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'meeting'}.md`;
};
