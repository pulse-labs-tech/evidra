// Sample workspace used until the backend exists, and as the reset target.
// Dates are relative to `now` so "Today" and "Yesterday" stay true.

import type { WorkspaceDocument } from './schemas';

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

/** People who can own an action item (the workspace members). */
export const WORKSPACE_MEMBERS = ['Duong Nguyen', 'Minh Tran', 'Alex Morgan', 'Jamie Lee'];
