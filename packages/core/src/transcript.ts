// Turns on-device transcription output (VAD-timed text spans) into transcript
// segments. Segments are keyed and cited by their whole start second, so spans
// that start in the same second are joined into one.

import type { Meeting, Segment } from './schemas';

export type TimedText = { start: number; end: number; text: string };

/** Speaker identification is not done on device yet. */
export const UNIDENTIFIED_SPEAKER = 'Speaker';

export function transcriptSegments(meetingId: string, spans: TimedText[]): Segment[] {
  const segments: Segment[] = [];
  for (const span of spans.toSorted((a, b) => a.start - b.start)) {
    const text = span.text.trim();
    if (!text) continue;
    const startSeconds = Math.max(0, Math.floor(span.start));
    const last = segments.at(-1);
    if (last && last.startSeconds === startSeconds) {
      last.text = `${last.text} ${text}`;
      last.endSeconds = Math.max(last.endSeconds ?? 0, span.end);
      continue;
    }
    segments.push({
      meetingId,
      speaker: UNIDENTIFIED_SPEAKER,
      startSeconds,
      endSeconds: Math.max(span.start, span.end),
      text,
    });
  }
  return segments;
}

/** Tag of meetings recorded and transcribed on this device (not sample data). */
export const RECORDED_TAG = 'Recorded';
export const isRecordedMeeting = (meeting: Meeting) => meeting.tag === RECORDED_TAG;

/** A meeting recorded and transcribed on this device. */
export function recordedMeeting({
  id,
  title,
  startedAt,
  audioSeconds,
}: {
  id: string;
  title: string;
  startedAt: Date;
  audioSeconds: number;
}): Meeting {
  return {
    id,
    title: title.trim() || 'Untitled meeting',
    tag: RECORDED_TAG,
    startedAt: startedAt.toISOString(),
    durationMinutes: Math.max(1, Math.round(audioSeconds / 60)),
    participants: [],
    shared: false,
  };
}
