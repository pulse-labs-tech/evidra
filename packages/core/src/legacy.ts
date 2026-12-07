// Removes the sample workspace an earlier version stored on this device (the
// web demo and early desktop builds), keeping real meetings and a profile the
// user edited.

import { defaultAfterConfirm, type Profile, type WorkspaceDocument } from './schemas';

const SAMPLE_IDS = new Set(['product', 'design', 'engineering', 'research']);
const SAMPLE_PROFILE = { name: 'Duong Nguyen', workspace: 'Studio workspace' };
const real = (meetingId: string | null) => meetingId === null || !SAMPLE_IDS.has(meetingId);

/**
 * The same document with everything the sample put there removed: its
 * meetings and their transcripts, summaries, action items, notes and activity,
 * its simulated connections and workflow state, and its profile (replaced by
 * `profile`). A document without the sample is returned as it is, so a
 * workflow the user set up survives every launch.
 */
export function withoutSampleData(doc: WorkspaceDocument, profile: Profile): WorkspaceDocument {
  const sampleProfile =
    doc.profile.name === SAMPLE_PROFILE.name && doc.profile.workspace === SAMPLE_PROFILE.workspace;
  if (!sampleProfile && doc.meetings.every((m) => real(m.id))) return doc;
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
    automation: { enabled: false, afterConfirm: defaultAfterConfirm() },
  };
}
