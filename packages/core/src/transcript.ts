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

/** Tags of meetings transcribed on this device, from a recording or an uploaded file. */
export const RECORDED_TAG = 'Recorded';
export const UPLOADED_TAG = 'Uploaded';
/** Recorded or uploaded and transcribed on this device: real data, never the sample. */
export const isOnDeviceMeeting = (meeting: Meeting) =>
  meeting.tag === RECORDED_TAG || meeting.tag === UPLOADED_TAG;

/** A meeting transcribed on this device; its id is also its recording's id. */
export function recordedMeeting({
  id,
  title,
  startedAt,
  audioSeconds,
  source = 'recording',
}: {
  id: string;
  title: string;
  startedAt: Date;
  audioSeconds: number;
  source?: 'recording' | 'upload';
}): Meeting {
  return {
    id,
    title: title.trim() || 'Untitled meeting',
    tag: source === 'upload' ? UPLOADED_TAG : RECORDED_TAG,
    startedAt: startedAt.toISOString(),
    durationMinutes: Math.max(1, Math.round(audioSeconds / 60)),
    participants: [],
    shared: false,
  };
}
