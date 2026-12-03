// Removes the sample workspace an earlier version stored on this device (the
// web demo and early desktop builds), keeping real meetings and a profile the
// user edited.

import type { Profile, WorkspaceDocument } from './schemas';

const SAMPLE_IDS = new Set(['product', 'design', 'engineering', 'research']);
const SAMPLE_PROFILE = { name: 'Duong Nguyen', workspace: 'Studio workspace' };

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
