// The sample meeting of the web demo.
//
// The browser app cannot record or transcribe (that needs the desktop app), so a
// first visit would show only empty states and nobody could see what a meeting,
// its transcript or the Home table look like. So the first time the browser opens
// an empty workspace it is given ONE meeting, clearly tagged "Sample".
//
// The rules, in one place so they stay easy to follow:
// - Once. A flag in storage records that the sample was offered. If the person
//   deletes the meeting it is gone for good: it is never put back, not even
//   after a reload. (Deleting uses the normal delete: nothing special.)
// - Only into an empty workspace. A workspace that already has meetings is
//   left alone, and counts as "offered" too.
// - Web only. The desktop app never calls this: it shows real data only.
// - It is a transcript and nothing else: no summary and no action items,
//   because those need an AI that is not connected, and nothing is faked.

import type { WorkspaceRepository, KeyValueStorage } from './repository';
import type { Meeting, Segment } from './schemas';
import { UNIDENTIFIED_SPEAKER } from './transcript';

/** The sample's id; stable, so tests and the "is this the sample?" check can name it. */
export const SAMPLE_MEETING_ID = 'sample-meeting';
/** Its tag: shown instead of "Recorded", which it was not. */
export const SAMPLE_TAG = 'Sample';

/** Storage key of the "already offered" flag. */
export const SAMPLE_OFFERED_KEY = 'evidra.sample-offered.v1';

/** Words of the sample, in the language in use when it is made (they are stored). */
export type SampleCopy = { title: string; transcript: string[] };

/** Seconds between the start of one passage and the next. */
const PASSAGE_SECONDS = 28;

/** The sample as a meeting and its transcript; `now` is when the person first opened the app. */
export function buildSampleMeeting(
  copy: SampleCopy,
  now: Date,
): { meeting: Meeting; segments: Segment[] } {
  const segments = copy.transcript.map((text, i): Segment => ({
    meetingId: SAMPLE_MEETING_ID,
    speaker: UNIDENTIFIED_SPEAKER,
    startSeconds: i * PASSAGE_SECONDS,
    endSeconds: i * PASSAGE_SECONDS + PASSAGE_SECONDS - 3,
    text,
  }));
  const meeting: Meeting = {
    id: SAMPLE_MEETING_ID,
    title: copy.title,
    tag: SAMPLE_TAG,
    startedAt: now.toISOString(),
    durationMinutes: Math.max(1, Math.round((segments.length * PASSAGE_SECONDS) / 60)),
    participants: [],
    shared: false,
  };
  return { meeting, segments };
}

/**
 * Offers the sample to a first visit. Returns true when it added the meeting.
 * `storage` holds the "already offered" flag (the browser's local storage).
 */
export async function seedSampleMeeting(
  repository: WorkspaceRepository,
  storage: KeyValueStorage,
  copy: SampleCopy,
  now = new Date(),
): Promise<boolean> {
  if (storage.getItem(SAMPLE_OFFERED_KEY)) return false;
  // set first: whatever happens next, the sample is never offered twice
  storage.setItem(SAMPLE_OFFERED_KEY, '1');
  if ((await repository.listMeetings()).length > 0) return false;
  const { meeting, segments } = buildSampleMeeting(copy, now);
  await repository.addMeeting(meeting, segments);
  return true;
}
