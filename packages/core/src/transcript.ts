// Turns on-device transcription output (timed text spans) into transcript
// segments. Segments are keyed and cited by their whole start second, so spans
// that start in the same second are joined into one.

import type { Meeting, Segment } from './schemas';

export type TimedText = { start: number; end: number; text: string };

/**
 * Speaker identification is not done on device yet. Stored with every segment, so it is an
 * identity, not words: screens show it through their messages.
 */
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

/**
 * The segment playing at `position` (seconds): the last one to start at or before it, or -1
 * before the first. Segments are in start order; a binary search, so a long transcript costs
 * the playhead a few steps a tick.
 */
export function segmentAt(segments: readonly Pick<Segment, 'startSeconds'>[], position: number) {
  let low = 0;
  let high = segments.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (segments[middle]!.startSeconds <= position) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
}

/** Tags of meetings transcribed on this device, from a recording or an uploaded file. */
export const RECORDED_TAG = 'Recorded';
export const UPLOADED_TAG = 'Uploaded';
/** Recorded or uploaded and transcribed on this device: real data, never the sample. */
export const isOnDeviceMeeting = (meeting: Meeting) =>
  meeting.tag === RECORDED_TAG || meeting.tag === UPLOADED_TAG;

/**
 * A meeting transcribed on this device; its id is also its recording's id. `untitled` is the
 * title of a meeting its owner did not name: it is stored, so it is written in the language
 * the app was in then.
 */
export function recordedMeeting({
  id,
  title,
  untitled,
  startedAt,
  audioSeconds,
  source = 'recording',
  language,
}: {
  id: string;
  title: string;
  untitled: string;
  startedAt: Date;
  audioSeconds: number;
  source?: 'recording' | 'upload';
  /** the language it was transcribed in, when the engine says */
  language?: string;
}): Meeting {
  return {
    id,
    title: title.trim() || untitled,
    tag: source === 'upload' ? UPLOADED_TAG : RECORDED_TAG,
    startedAt: startedAt.toISOString(),
    durationMinutes: Math.max(1, Math.round(audioSeconds / 60)),
    participants: [],
    shared: false,
    ...(language && { language }),
  };
}
