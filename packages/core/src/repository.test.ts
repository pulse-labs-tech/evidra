import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { createSampleWorkspace } from './fixtures';
import {
  createLocalRepository,
  memoryStorage,
  doneRate,
  needsAttention,
  NotFoundError,
  StorageError,
} from './repository';
import { defaultAfterConfirm } from './schemas';

const NOW = new Date('2026-12-02T10:00:00');
const PROFILE = { name: 'Admin', workspace: 'My workspace', language: 'vi' } as const;

// A workspace holding one meeting with its transcript, summary and action items
// (id 'rec-1', as a recording would have), written the way the app stores it.
const withMeeting = (storage = memoryStorage()) => {
  const doc = createSampleWorkspace(NOW);
  const rename = <T extends { meetingId: string }>(x: T) => ({ ...x, meetingId: 'rec-1' });
  storage.setItem(
    'evidra.workspace.v1',
    JSON.stringify({
      ...doc,
      meetings: [{ ...doc.meetings[0]!, id: 'rec-1' }],
      segments: doc.segments.map(rename),
      actionItems: doc.actionItems.map(rename),
      summaries: doc.summaries.map(rename),
      notes: {},
      activity: [],
      profile: PROFILE,
    }),
  );
  return storage;
};
const setup = (storage = memoryStorage()) => {
  let n = 0;
  return {
    storage,
    repo: createLocalRepository({
      storage,
      now: () => NOW,
      id: () => `id-${++n}`,
      profile: PROFILE,
    }),
  };
};

describe('createLocalRepository', () => {
  it('starts empty: no meetings, connections, workflow or made-up history', async () => {
    const { repo } = setup();
    expect(await repo.listMeetings()).toEqual([]);
    expect(await repo.listConnections()).toEqual([]);
    expect(await repo.getAutomation()).toEqual({
      enabled: false,
      afterConfirm: defaultAfterConfirm(),
    });
    expect(await repo.getProfile()).toEqual(PROFILE);
    expect((await repo.dailyActivity(4)).every((d) => d.value === 0)).toBe(true);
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
    const { repo, storage } = setup(withMeeting());
    await repo.updateActionItem('mobile-scope', { owner: 'Minh Tran', due: '2026-12-05' });
    const reopened = setup(storage).repo;
    const [item] = await reopened.listActionItems('rec-1');
    expect(item).toMatchObject({ owner: 'Minh Tran', due: '2026-12-05' });
  });

  it('rejects unknown action items', async () => {
    const { repo } = setup(withMeeting());
    await expect(repo.updateActionItem('nope', { done: true })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('versions summary edits', async () => {
    const { repo } = setup(withMeeting());
    const saved = await repo.saveSummary('rec-1', 'Edited.');
    expect(saved).toEqual({
      meetingId: 'rec-1',
      text: 'Edited.',
      version: 2,
      editedByUser: true,
    });
  });

  it('falls back to an empty workspace when storage holds invalid data', async () => {
    const storage = memoryStorage();
    storage.setItem('evidra.workspace.v1', '{"version":1,"meetings":"broken"}');
    const { repo } = setup(storage);
    expect(await repo.listMeetings()).toEqual([]);
  });

  it('logs activity now, or at the time it happened, newest first', async () => {
    const { repo } = setup(withMeeting());
    await repo.logActivity('rec-1', 'Transcribed');
    await repo.logActivity('rec-1', 'Recording started', '2020-01-01T09:00:00.000Z');
    const lines = await repo.listActivity('rec-1');
    expect(lines.map((a) => a.message)).toEqual(['Transcribed', 'Recording started']);
    expect(lines[1]!.at).toBe('2020-01-01T09:00:00.000Z');
    await expect(repo.logActivity('rec-1', 'x', 'yesterday')).rejects.toThrow('datetime');
  });

  it('reset empties the workspace but keeps the profile and connections', async () => {
    const { repo } = setup(withMeeting());
    await repo.saveProfile({ name: 'Tuan Truong', workspace: 'Pulse Labs', language: 'vi' });
    await repo.setConnected('slack', true);
    await repo.saveNotes('rec-1', 'secret');
    await repo.logActivity('rec-1', 'Edited');
    await repo.resetLocalData();
    expect(await repo.getNotes('rec-1')).toBe('');
    expect(await repo.listActivity('rec-1')).toEqual([]);
    expect((await repo.getProfile()).workspace).toBe('Pulse Labs');
    expect(await repo.listConnections()).toContain('slack');
  });

  it('counts action items that need an owner or a due date', async () => {
    const { repo } = setup(withMeeting());
    expect(needsAttention(await repo.listActionItems())).toBe(1);
  });

  it('keeps the cover a person chose, and goes back to automatic', async () => {
    const { repo, storage } = setup(withMeeting());
    expect((await repo.getMeeting('rec-1'))?.cover).toBeUndefined();
    await repo.setMeetingCover('rec-1', { composition: 2, palette: 4, variation: 7 });
    const reopened = setup(storage).repo;
    expect((await reopened.getMeeting('rec-1'))?.cover).toEqual({
      composition: 2,
      palette: 4,
      variation: 7,
    });
    // an empty choice is no choice; so is null
    await reopened.setMeetingCover('rec-1', {});
    expect((await reopened.getMeeting('rec-1'))?.cover).toBeUndefined();
    await reopened.setMeetingCover('rec-1', { palette: 1 });
    await reopened.setMeetingCover('rec-1', null);
    expect((await reopened.getMeeting('rec-1'))?.cover).toBeUndefined();
    await expect(reopened.setMeetingCover('rec-1', { palette: 99 })).rejects.toThrow(/palette/);
    await expect(reopened.setMeetingCover('nope', null)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('renames and deletes a meeting with everything attached to it', async () => {
    const { repo, storage } = setup(withMeeting());
    await repo.renameMeeting('rec-1', '  Họp chiến lược  ');
    expect((await repo.getMeeting('rec-1'))?.title).toBe('Họp chiến lược');
    await repo.saveNotes('rec-1', 'note');
    await repo.logActivity('rec-1', 'Edited');
    await repo.deleteMeeting('rec-1');
    const reopened = setup(storage).repo;
    expect(await reopened.getMeeting('rec-1')).toBeNull();
    expect(await reopened.listSegments('rec-1')).toEqual([]);
    expect(await reopened.listActionItems('rec-1')).toEqual([]);
    expect(await reopened.getSummary('rec-1')).toBeNull();
    expect(await reopened.getNotes('rec-1')).toBe('');
    expect(await reopened.listActivity('rec-1')).toEqual([]);
    await expect(repo.renameMeeting('rec-1', 'x')).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('createLocalRepository (failed writes)', () => {
  const meeting = {
    id: 'rec-2',
    title: 'Họp',
    tag: 'Recorded',
    startedAt: '2026-12-03T09:00:00.000Z',
    durationMinutes: 1,
    participants: [],
    shared: false,
  };

  it('rejects a change the device could not store and keeps the last stored state', async () => {
    const storage = memoryStorage();
    const { repo } = setup(storage);
    await repo.saveNotes('rec-1', 'kept');
    storage.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    await expect(repo.addMeeting(meeting, [])).rejects.toBeInstanceOf(StorageError);
    expect(await repo.listMeetings()).toEqual([]);
    expect(await repo.getNotes('rec-1')).toBe('kept');
  });

  it('leaves the workspace untouched when a change is invalid', async () => {
    const { repo } = setup();
    await expect(repo.addMeeting({ ...meeting, title: '' }, [])).rejects.toBeInstanceOf(ZodError);
    // a later valid change still works: the invalid one never reached the document
    await repo.addMeeting(meeting, []);
    expect((await repo.listMeetings()).map((m) => m.id)).toEqual(['rec-2']);
  });
});

describe('createLocalRepository (workflow)', () => {
  it('keeps the workflow the user set up across launches', async () => {
    const { repo, storage } = setup();
    const afterConfirm = [
      { id: 's1', action: 'send-summary', destination: 'email', enabled: false },
    ] as const;
    await repo.updateAutomation({ afterConfirm: [...afterConfirm] });
    expect((await setup(storage).repo.getAutomation()).afterConfirm).toEqual(afterConfirm);
  });

  it('gives a document stored by an older version the example workflow', async () => {
    const storage = memoryStorage();
    const { repo } = setup(storage);
    await repo.saveNotes('x', 'y');
    const stored = JSON.parse(storage.getItem('evidra.workspace.v1')!);
    stored.automation = { enabled: false, jiraSync: 'ok' };
    storage.setItem('evidra.workspace.v1', JSON.stringify(stored));
    const reopened = setup(storage).repo;
    expect(await reopened.getNotes('x')).toBe('y');
    expect(await reopened.getAutomation()).toEqual({
      enabled: false,
      afterConfirm: defaultAfterConfirm(),
    });
  });
});

describe('createLocalRepository (older data)', () => {
  it('strips sample data an earlier version stored, keeping real meetings', async () => {
    const storage = memoryStorage();
    const sample = createSampleWorkspace(NOW);
    storage.setItem(
      'evidra.workspace.v1',
      JSON.stringify({
        ...sample,
        meetings: [
          ...sample.meetings,
          {
            id: 'rec-1',
            title: 'Họp nhóm',
            tag: 'Recorded',
            startedAt: '2026-12-03T09:00:00.000Z',
            durationMinutes: 2,
            participants: [],
            shared: false,
          },
        ],
        segments: [
          ...sample.segments,
          { meetingId: 'rec-1', speaker: 'Speaker', startSeconds: 0, text: 'xin chào' },
        ],
        notes: { product: 'sample note' },
      }),
    );
    const { repo } = setup(storage);
    expect((await repo.listMeetings()).map((m) => m.id)).toEqual(['rec-1']);
    expect(await repo.listSegments('rec-1')).toHaveLength(1);
    expect(await repo.listActionItems()).toEqual([]);
    expect(await repo.getSummary('product')).toBeNull();
    expect(await repo.getNotes('product')).toBe('');
    expect(await repo.listConnections()).toEqual([]);
    expect(await repo.getAutomation()).toEqual({
      enabled: false,
      afterConfirm: defaultAfterConfirm(),
    });
    // the sample's profile is replaced
    expect((await repo.getProfile()).name).toBe('Admin');
  });

  it('keeps a profile the user edited', async () => {
    const { repo, storage } = setup();
    await repo.saveProfile({ name: 'Tuan', workspace: 'Pulse', language: 'vi' });
    expect((await setup(storage).repo.getProfile()).name).toBe('Tuan');
  });
});

describe('doneRate', () => {
  it('is the rounded share of finished items, or null with none', () => {
    expect(doneRate([])).toBeNull();
    expect(doneRate([{ done: true }, { done: false }, { done: false }])).toBe(33);
    expect(doneRate([{ done: true }])).toBe(100);
  });
});
