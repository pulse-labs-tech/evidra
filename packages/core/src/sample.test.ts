import { describe, expect, it } from 'vitest';
import { createLocalRepository, memoryStorage } from './repository';
import {
  buildSampleMeeting,
  SAMPLE_MEETING_ID,
  SAMPLE_OFFERED_KEY,
  SAMPLE_TAG,
  seedSampleMeeting,
} from './sample';
import type { Meeting } from './schemas';

const copy = { title: 'Sample meeting', transcript: ['One.', 'Two.', 'Three.'] };
const NOW = new Date('2026-12-07T09:00:00Z');
const open = () => {
  const storage = memoryStorage();
  return { storage, repository: createLocalRepository({ storage }) };
};

describe('buildSampleMeeting', () => {
  it('is a tagged meeting whose transcript follows the copy, a passage every 28 seconds', () => {
    const { meeting, segments } = buildSampleMeeting(copy, NOW);
    expect(meeting).toMatchObject({
      id: SAMPLE_MEETING_ID,
      tag: SAMPLE_TAG,
      title: 'Sample meeting',
    });
    expect(meeting.startedAt).toBe(NOW.toISOString());
    expect(segments.map((s) => [s.startSeconds, s.text])).toEqual([
      [0, 'One.'],
      [28, 'Two.'],
      [56, 'Three.'],
    ]);
  });
});

describe('seedSampleMeeting', () => {
  it('adds the sample to an empty workspace, with its transcript', async () => {
    const { storage, repository } = open();
    expect(await seedSampleMeeting(repository, storage, copy, NOW)).toBe(true);
    expect((await repository.listMeetings()).map((m) => m.id)).toEqual([SAMPLE_MEETING_ID]);
    expect(await repository.listSegments(SAMPLE_MEETING_ID)).toHaveLength(3);
  });

  it('offers it once: not again on the next visit', async () => {
    const { storage, repository } = open();
    await seedSampleMeeting(repository, storage, copy, NOW);
    expect(await seedSampleMeeting(repository, storage, copy, NOW)).toBe(false);
    expect(await repository.listMeetings()).toHaveLength(1);
  });

  it('never brings it back once the person has deleted it', async () => {
    const { storage, repository } = open();
    await seedSampleMeeting(repository, storage, copy, NOW);
    await repository.deleteMeeting(SAMPLE_MEETING_ID);
    expect(await seedSampleMeeting(repository, storage, copy, NOW)).toBe(false);
    expect(await repository.listMeetings()).toEqual([]);
  });

  it('leaves a workspace that already has meetings alone, and counts it as offered', async () => {
    const { storage, repository } = open();
    const own: Meeting = {
      id: 'mine',
      title: 'Mine',
      tag: 'Recorded',
      startedAt: NOW.toISOString(),
      durationMinutes: 5,
      participants: [],
      shared: false,
    };
    await repository.addMeeting(own, []);
    expect(await seedSampleMeeting(repository, storage, copy, NOW)).toBe(false);
    expect(storage.getItem(SAMPLE_OFFERED_KEY)).toBe('1');
    await repository.deleteMeeting('mine');
    expect(await seedSampleMeeting(repository, storage, copy, NOW)).toBe(false);
  });
});
