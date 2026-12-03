// The data seam. Screens talk to a WorkspaceRepository through TanStack Query;
// today it is backed by local storage (createLocalRepository), later by the
// API client with the same interface.

import { type DayActivity, dailyActivity, sampleHistory } from './activity';
import { createSampleWorkspace, withoutSampleData } from './sample';
import {
  type ActionItem,
  type ActionItemPatch,
  type Activity,
  type Automation,
  type IntegrationId,
  type Meeting,
  type Profile,
  type Segment,
  type Summary,
  type WorkspaceDocument,
  WorkspaceDocumentSchema,
} from './schemas';

export interface WorkspaceRepository {
  listMeetings(): Promise<Meeting[]>;
  getMeeting(id: string): Promise<Meeting | null>;
  listSegments(meetingId: string): Promise<Segment[]>;
  /** Stores a captured meeting and its transcript (replaces one with the same id). */
  addMeeting(meeting: Meeting, segments: Segment[]): Promise<Meeting>;
  renameMeeting(id: string, title: string): Promise<Meeting>;
  /** Removes a meeting with its transcript, summary, action items, notes and activity. */
  deleteMeeting(id: string): Promise<void>;
  /** meetings per day, whole weeks ending with the current one */
  dailyActivity(weeks: number): Promise<DayActivity[]>;

  listActionItems(meetingId?: string): Promise<ActionItem[]>;
  updateActionItem(id: string, patch: ActionItemPatch): Promise<ActionItem>;

  getSummary(meetingId: string): Promise<Summary | null>;
  saveSummary(meetingId: string, text: string): Promise<Summary>;

  getNotes(meetingId: string): Promise<string>;
  saveNotes(meetingId: string, text: string): Promise<void>;

  listActivity(meetingId: string): Promise<Activity[]>;
  logActivity(meetingId: string | null, message: string): Promise<Activity>;

  getProfile(): Promise<Profile>;
  saveProfile(profile: Profile): Promise<Profile>;

  listConnections(): Promise<IntegrationId[]>;
  setConnected(id: IntegrationId, connected: boolean): Promise<IntegrationId[]>;

  getAutomation(): Promise<Automation>;
  updateAutomation(patch: Partial<Automation>): Promise<Automation>;

  /** Back to the starting workspace (sample or empty), keeping the profile and connections. */
  resetLocalData(): Promise<void>;
}

/** The subset of the Web Storage API the local repository needs. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const memoryStorage = (): KeyValueStorage => {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v) };
};

export class NotFoundError extends Error {
  constructor(what: string, id: string) {
    super(`${what} "${id}" not found`);
    this.name = 'NotFoundError';
  }
}

const STORAGE_KEY = 'evidra.workspace.v1';

/** A workspace with nothing in it yet: no meetings, connections or workflow. */
export const createEmptyWorkspace = (profile: Profile): WorkspaceDocument => ({
  version: 1,
  meetings: [],
  segments: [],
  actionItems: [],
  summaries: [],
  notes: {},
  activity: [],
  profile,
  connections: [],
  automation: { enabled: false, jiraSync: 'ok' },
});

export function createLocalRepository({
  storage,
  now = () => new Date(),
  id = () => crypto.randomUUID(),
  seed = 'sample',
  profile = { name: 'You', workspace: 'My workspace', language: 'auto' },
}: {
  storage: KeyValueStorage;
  now?: () => Date;
  id?: () => string;
  /**
   * 'sample': start from (and reset to) the sample workspace — the web demo.
   * 'empty': real data only; sample data stored by an earlier version is removed.
   */
  seed?: 'sample' | 'empty';
  /** the profile an empty workspace starts with */
  profile?: Profile;
}): WorkspaceRepository {
  const fresh = () =>
    seed === 'sample' ? createSampleWorkspace(now()) : createEmptyWorkspace(profile);
  // Invalid or missing data falls back to a fresh workspace, never to a crash.
  const read = (): WorkspaceDocument => {
    try {
      const raw = storage.getItem(STORAGE_KEY);
      const parsed = raw ? WorkspaceDocumentSchema.safeParse(JSON.parse(raw)) : null;
      if (parsed?.success) {
        return seed === 'sample' ? parsed.data : withoutSampleData(parsed.data, profile);
      }
    } catch {
      // unreadable JSON: same as missing
    }
    return fresh();
  };
  const write = (doc: WorkspaceDocument) => {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(doc));
    } catch {
      // quota or private mode: the session keeps working in memory
    }
  };
  let doc = read();
  const update = <T>(change: (draft: WorkspaceDocument) => T): T => {
    const result = change(doc);
    doc = WorkspaceDocumentSchema.parse(doc);
    write(doc);
    return result;
  };
  const clone = <T>(value: T): T => structuredClone(value);

  return {
    listMeetings: async () =>
      clone([...doc.meetings].sort((a, b) => b.startedAt.localeCompare(a.startedAt))),
    getMeeting: async (meetingId) => clone(doc.meetings.find((m) => m.id === meetingId) ?? null),
    listSegments: async (meetingId) =>
      clone(
        doc.segments
          .filter((s) => s.meetingId === meetingId)
          .sort((a, b) => a.startSeconds - b.startSeconds),
      ),
    addMeeting: async (meeting, segments) =>
      update((d) => {
        d.meetings = [...d.meetings.filter((m) => m.id !== meeting.id), meeting];
        d.segments = [
          ...d.segments.filter((s) => s.meetingId !== meeting.id),
          ...segments.map((s) => ({ ...s, meetingId: meeting.id })),
        ];
        return clone(meeting);
      }),
    renameMeeting: async (meetingId, title) =>
      update((d) => {
        const meeting = d.meetings.find((m) => m.id === meetingId);
        if (!meeting) throw new NotFoundError('Meeting', meetingId);
        meeting.title = title.trim() || meeting.title;
        return clone(meeting);
      }),
    deleteMeeting: async (meetingId) =>
      update((d) => {
        d.meetings = d.meetings.filter((m) => m.id !== meetingId);
        d.segments = d.segments.filter((s) => s.meetingId !== meetingId);
        d.actionItems = d.actionItems.filter((a) => a.meetingId !== meetingId);
        d.summaries = d.summaries.filter((s) => s.meetingId !== meetingId);
        d.activity = d.activity.filter((a) => a.meetingId !== meetingId);
        delete d.notes[meetingId];
      }),

    // the sample's made-up history fills the demo's chart; real data has none
    dailyActivity: async (weeks) =>
      dailyActivity(doc.meetings, {
        weeks,
        now: now(),
        history: seed === 'sample' ? sampleHistory : undefined,
      }),

    listActionItems: async (meetingId) =>
      clone(meetingId ? doc.actionItems.filter((a) => a.meetingId === meetingId) : doc.actionItems),
    updateActionItem: async (itemId, patch) =>
      update((d) => {
        const item = d.actionItems.find((a) => a.id === itemId);
        if (!item) throw new NotFoundError('Action item', itemId);
        Object.assign(item, patch);
        return clone(item);
      }),

    getSummary: async (meetingId) =>
      clone(doc.summaries.find((s) => s.meetingId === meetingId) ?? null),
    saveSummary: async (meetingId, text) =>
      update((d) => {
        const current = d.summaries.find((s) => s.meetingId === meetingId);
        const next: Summary = {
          meetingId,
          text,
          version: (current?.version ?? 0) + 1,
          editedByUser: true,
        };
        d.summaries = [...d.summaries.filter((s) => s.meetingId !== meetingId), next];
        return clone(next);
      }),

    getNotes: async (meetingId) => doc.notes[meetingId] ?? '',
    saveNotes: async (meetingId, text) =>
      update((d) => {
        d.notes[meetingId] = text;
      }),

    listActivity: async (meetingId) =>
      clone(
        doc.activity
          .filter((a) => a.meetingId === meetingId || a.meetingId === null)
          .sort((a, b) => b.at.localeCompare(a.at)),
      ),
    logActivity: async (meetingId, message) =>
      update((d) => {
        const entry: Activity = { id: id(), meetingId, message, at: now().toISOString() };
        d.activity.push(entry);
        return clone(entry);
      }),

    getProfile: async () => clone(doc.profile),
    saveProfile: async (profile) =>
      update((d) => {
        d.profile = profile;
        return clone(profile);
      }),

    listConnections: async () => clone(doc.connections),
    setConnected: async (integration, connected) =>
      update((d) => {
        const others = d.connections.filter((c) => c !== integration);
        d.connections = connected ? [...others, integration] : others;
        return clone(d.connections);
      }),

    getAutomation: async () => clone(doc.automation),
    updateAutomation: async (patch) =>
      update((d) => {
        d.automation = { ...d.automation, ...patch };
        return clone(d.automation);
      }),

    resetLocalData: async () => {
      doc = { ...fresh(), profile: doc.profile, connections: doc.connections };
      write(doc);
    },
  };
}

/** Action items nobody owns yet or with no due date: the "needs attention" count. */
export const needsAttention = (items: ActionItem[]) =>
  items.filter((a) => !a.done && (!a.owner || !a.due)).length;
