// The sample workspace of the web demo (and its reset target). The desktop app
// never shows it: it starts empty and strips any sample data it finds.
// Dates are relative to `now` so "Today" and "Yesterday" stay true.

import type { Profile, Segment, WorkspaceDocument } from './schemas';

const at = (now: Date, daysAgo: number, hours: number, minutes: number) => {
  const d = new Date(now);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
};

export const SAMPLE_SUMMARY =
  'The team agreed to simplify onboarding and finalize the mobile scope this week, targeting a December 10 launch.';

export function createSampleWorkspace(now = new Date()): WorkspaceDocument {
  return {
    version: 1,
    meetings: [
      {
        id: 'product',
        title: 'Product strategy & roadmap',
        tag: 'Product',
        startedAt: at(now, 0, 9, 0),
        durationMinutes: 48,
        participants: ['Alex Morgan', 'Duong Nguyen', 'Minh Tran'],
        shared: false,
      },
      {
        id: 'design',
        title: 'Design team weekly',
        tag: 'Design',
        startedAt: at(now, 1, 14, 0),
        durationMinutes: 32,
        participants: ['Jamie Lee', 'Duong Nguyen', 'Alex Morgan'],
        shared: true,
      },
      {
        id: 'engineering',
        title: 'Engineering standup',
        tag: 'Engineering',
        startedAt: at(now, 1, 10, 0),
        durationMinutes: 18,
        participants: ['Minh Tran', 'Duong Nguyen'],
        shared: false,
      },
      {
        id: 'research',
        title: 'Customer discovery · Acme',
        tag: 'Research',
        startedAt: at(now, 7, 15, 30),
        durationMinutes: 42,
        participants: ['Alex Morgan', 'Jamie Lee'],
        shared: true,
      },
    ],
    segments: [
      {
        meetingId: 'product',
        speaker: 'Alex Morgan',
        startSeconds: 12,
        text: 'Thanks everyone for joining. Today we’re aligning on our Q4 product direction and making sure we’re focused on the right problems.',
        topic: 'Priorities',
      },
      {
        meetingId: 'product',
        speaker: 'Duong Nguyen',
        startSeconds: 154,
        text: 'The biggest opportunity is making our onboarding simpler. We should finalize the mobile scope this week and launch on December 10.',
        topic: 'Roadmap',
      },
      {
        meetingId: 'product',
        speaker: 'Minh Tran',
        startSeconds: 318,
        text: 'I’ll prepare the API contract by Friday. That should give the design team everything they need to move forward.',
        topic: 'Actions',
      },
      {
        meetingId: 'product',
        speaker: 'Alex Morgan',
        startSeconds: 522,
        text: 'Agreed. Let’s prioritize onboarding and keep the advanced workflow builder for the next release.',
        topic: 'Priorities',
      },
    ],
    actionItems: [
      {
        id: 'mobile-scope',
        meetingId: 'product',
        title: 'Finalize mobile experience scope',
        owner: null,
        due: null,
        done: false,
        sourceSeconds: 154,
      },
      {
        id: 'api-contract',
        meetingId: 'product',
        title: 'Prepare API contract for review',
        owner: 'Minh Tran',
        due: at(now, -2, 12, 0).slice(0, 10),
        done: false,
        sourceSeconds: 318,
      },
      {
        id: 'onboarding-roadmap',
        meetingId: 'product',
        title: 'Update the onboarding roadmap',
        owner: 'Duong Nguyen',
        due: at(now, -5, 12, 0).slice(0, 10),
        done: false,
        sourceSeconds: 522,
      },
    ],
    summaries: [{ meetingId: 'product', text: SAMPLE_SUMMARY, version: 1, editedByUser: false }],
    notes: {},
    activity: [],
    profile: { name: 'Duong Nguyen', workspace: 'Studio workspace', language: 'auto' },
    connections: ['google-calendar'],
    automation: { enabled: true, jiraSync: 'failed' },
  };
}

/** People who can own an action item in the sample workspace. */
export const WORKSPACE_MEMBERS = ['Duong Nguyen', 'Minh Tran', 'Alex Morgan', 'Jamie Lee'];

const SAMPLE_IDS = new Set(createSampleWorkspace().meetings.map((m) => m.id));
const SAMPLE_PROFILE = createSampleWorkspace().profile;

/**
 * The same document with everything the sample put there removed: its
 * meetings and their transcripts, summaries, action items, notes and activity,
 * the simulated connections and workflow state, and the sample profile
 * (replaced by `profile`). Real meetings and a profile the user edited stay.
 */
export function withoutSampleData(doc: WorkspaceDocument, profile: Profile): WorkspaceDocument {
  const real = (meetingId: string | null) => meetingId === null || !SAMPLE_IDS.has(meetingId);
  const sampleProfile =
    doc.profile.name === SAMPLE_PROFILE.name && doc.profile.workspace === SAMPLE_PROFILE.workspace;
  return {
    ...doc,
    meetings: doc.meetings.filter((m) => real(m.id)),
    segments: doc.segments.filter((s) => real(s.meetingId)),
    actionItems: doc.actionItems.filter((a) => real(a.meetingId)),
    summaries: doc.summaries.filter((s) => real(s.meetingId)),
    notes: Object.fromEntries(Object.entries(doc.notes).filter(([id]) => real(id))),
    activity: doc.activity.filter((a) => real(a.meetingId)),
    profile: sampleProfile ? profile : doc.profile,
    connections: [],
    automation: { enabled: false, jiraSync: 'ok' },
  };
}

/**
 * The conversation the web demo's simulated live screen plays: the product
 * meeting's turns plus four more. Never saved as a meeting.
 */
export const SAMPLE_CONVERSATION: Omit<Segment, 'meetingId'>[] = [
  ...createSampleWorkspace()
    .segments.filter((s) => s.meetingId === 'product')
    .map(({ meetingId: _meetingId, ...turn }) => turn),
  {
    speaker: 'Jamie Lee',
    startSeconds: 646,
    text: 'I’ll validate the onboarding flow with new customers and share the findings before our next planning session. I’ll include unresolved questions so Product and Engineering can review the trade-offs together.',
    topic: 'Actions',
  },
  {
    speaker: 'Duong Nguyen',
    startSeconds: 738,
    text: 'Let’s keep the first release focused on the core mobile experience. Advanced customization can wait until we have reviewed usability feedback. We should document what is out of scope so everyone has the same expectations.',
    topic: 'Priorities',
  },
  {
    speaker: 'Minh Tran',
    startSeconds: 845,
    text: 'Can we hold a cross-functional review next Wednesday? We can walk through API dependencies, accessibility findings, and any remaining launch risks. Please bring the longer edge cases, not just the happy path.',
    topic: 'Roadmap',
  },
  {
    speaker: 'Alex Morgan',
    startSeconds: 924,
    text: 'That works. We still need to resolve the final mobile scope, but the priorities are clear. Let’s capture open questions in our notes and use the review to decide whether the December 10 target is still realistic.',
    topic: 'Priorities',
  },
];

/** A moment the (sample) assistant flags while the conversation plays. */
export type LiveNote = {
  id: string;
  kind: 'Action item' | 'Decision' | 'Key date';
  title: string;
  detail: string;
  sourceSeconds: number;
};

/** In the order they come up in the conversation. */
export const SAMPLE_LIVE_NOTES: LiveNote[] = [
  {
    id: 'launch',
    kind: 'Key date',
    title: 'Target launch: December 10',
    detail: 'Finalize the mobile scope this week.',
    sourceSeconds: 154,
  },
  {
    id: 'api',
    kind: 'Action item',
    title: 'Prepare the API contract',
    detail: 'Minh Tran · Due Friday',
    sourceSeconds: 318,
  },
  {
    id: 'onboarding',
    kind: 'Decision',
    title: 'Prioritize onboarding',
    detail: 'Move the advanced workflow builder to a later release.',
    sourceSeconds: 522,
  },
  {
    id: 'research',
    kind: 'Action item',
    title: 'Validate the onboarding flow with new customers',
    detail:
      'Jamie Lee · Share findings and unresolved questions with Product and Engineering before the next planning session.',
    sourceSeconds: 646,
  },
  {
    id: 'scope',
    kind: 'Decision',
    title: 'Keep the first release focused on the core mobile experience',
    detail: 'Defer advanced customization until usability feedback has been reviewed.',
    sourceSeconds: 738,
  },
  {
    id: 'review',
    kind: 'Key date',
    title: 'Cross-functional review next Wednesday',
    detail: 'Review API dependencies, accessibility findings, and remaining launch risks together.',
    sourceSeconds: 845,
  },
];
