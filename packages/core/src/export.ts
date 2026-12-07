// Meeting export: a Markdown document with the summary and the timestamped
// transcript, so every claim can still be traced to its source.

import { formatTime } from './format';
import type { Meeting, Segment, Summary } from './schemas';

export function meetingToMarkdown(meeting: Meeting, summary: Summary | null, segments: Segment[]) {
  const transcript = segments
    .map((s) => `**${formatTime(s.startSeconds)} · ${s.speaker}**\n${s.text}`)
    .join('\n\n');
  return [
    `# ${meeting.title}`,
    `${meeting.participants.join(', ')} · ${meeting.durationMinutes} min`,
    '## Summary',
    summary?.text ?? '_No summary yet._',
    '## Transcript',
    transcript || '_No transcript yet._',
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
