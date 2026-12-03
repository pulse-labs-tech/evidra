import { describe, expect, it } from 'vitest';
import { createLocalRepository, memoryStorage, needsAttention, NotFoundError } from './repository';

const NOW = new Date('2026-12-02T10:00:00');
const setup = (storage = memoryStorage()) => {
  let n = 0;
  return {
    storage,
    repo: createLocalRepository({ storage, now: () => NOW, id: () => `id-${++n}` }),
  };
};

describe('createLocalRepository', () => {
  it('starts from the sample workspace, newest meeting first', async () => {
    const { repo } = setup();
    const meetings = await repo.listMeetings();
    expect(meetings.map((m) => m.id)).toEqual(['product', 'design', 'engineering', 'research']);
    expect(await repo.listSegments('product')).toHaveLength(4);
  });

  it('stores a recorded meeting with its transcript, persisted', async () => {
    const { repo, storage } = setup();
    const meeting = {
      id: 'rec-1',
      title: 'Họp nhóm',
      tag: 'Recorded',
      startedAt: '2026-12-03T09:00:00.000Z',
      durationMinutes: 1,
      participants: [],
      shared: false,
    };
    await repo.addMeeting(meeting, [
      { meetingId: 'ignored', speaker: 'Speaker', startSeconds: 4, endSeconds: 9.5, text: 'b' },
      { meetingId: 'ignored', speaker: 'Speaker', startSeconds: 0, endSeconds: 3.2, text: 'a' },
    ]);
    const reopened = setup(storage).repo;
    expect((await reopened.listMeetings())[0]?.id).toBe('rec-1');
    const segments = await reopened.listSegments('rec-1');
    expect(segments.map((s) => [s.meetingId, s.text, s.endSeconds])).toEqual([
      ['rec-1', 'a', 3.2],
      ['rec-1', 'b', 9.5],
    ]);
  });

  it('persists action item changes across instances', async () => {
    const { repo, storage } = setup();
    await repo.updateActionItem('mobile-scope', { owner: 'Minh Tran', due: '2026-12-05' });
    const reopened = setup(storage).repo;
    const [item] = await reopened.listActionItems('product');
    expect(item).toMatchObject({ owner: 'Minh Tran', due: '2026-12-05' });
  });

  it('rejects unknown action items', async () => {
    const { repo } = setup();
    await expect(repo.updateActionItem('nope', { done: true })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('versions summary edits', async () => {
    const { repo } = setup();
    const saved = await repo.saveSummary('product', 'Edited.');
    expect(saved).toEqual({
      meetingId: 'product',
      text: 'Edited.',
      version: 2,
      editedByUser: true,
    });
  });

  it('falls back to the sample when storage holds invalid data', async () => {
    const storage = memoryStorage();
    storage.setItem('evidra.workspace.v1', '{"version":1,"meetings":"broken"}');
    const { repo } = setup(storage);
    expect(await repo.listMeetings()).toHaveLength(4);
  });

  it('reset restores the sample but keeps the profile and connections', async () => {
    const { repo } = setup();
    await repo.saveProfile({ name: 'Tuan Truong', workspace: 'Pulse Labs', language: 'vi' });
    await repo.setConnected('slack', true);
    await repo.saveNotes('product', 'secret');
    await repo.logActivity('product', 'Edited');
    await repo.resetLocalData();
    expect(await repo.getNotes('product')).toBe('');
    expect(await repo.listActivity('product')).toEqual([]);
    expect((await repo.getProfile()).workspace).toBe('Pulse Labs');
    expect(await repo.listConnections()).toContain('slack');
  });

  it('counts action items that need an owner or a due date', async () => {
    const { repo } = setup();
    expect(needsAttention(await repo.listActionItems())).toBe(1);
  });
});
