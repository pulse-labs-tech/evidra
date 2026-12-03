// Domain model. Every value that crosses a boundary (storage, IPC, network)
// is parsed with these schemas; the TypeScript types are inferred from them so
// the two can't drift.

import { z } from 'zod';

export const MeetingSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  tag: z.string(),
  startedAt: z.iso.datetime(),
  durationMinutes: z.number().int().positive(),
  participants: z.array(z.string().min(1)),
  shared: z.boolean(),
});
export type Meeting = z.infer<typeof MeetingSchema>;

export const TopicSchema = z.enum(['Priorities', 'Roadmap', 'Actions']);
export type Topic = z.infer<typeof TopicSchema>;

/** One speaker turn of a transcript; `startSeconds` is the citation anchor. */
export const SegmentSchema = z.object({
  meetingId: z.string(),
  speaker: z.string(),
  startSeconds: z.number().int().nonnegative(),
  /** set by on-device transcription (from voice activity detection) */
  endSeconds: z.number().nonnegative().optional(),
  text: z.string(),
  /** set by the (sample) AI pass; real transcripts have none yet */
  topic: TopicSchema.optional(),
});
export type Segment = z.infer<typeof SegmentSchema>;

export const ActionItemSchema = z.object({
  id: z.string(),
  meetingId: z.string(),
  title: z.string().min(1),
  /** null until someone takes it */
  owner: z.string().nullable(),
  /** ISO date (YYYY-MM-DD) or null */
  due: z.iso.date().nullable(),
  done: z.boolean(),
  /** transcript second the item was extracted from */
  sourceSeconds: z.number().int().nonnegative(),
});
export type ActionItem = z.infer<typeof ActionItemSchema>;
export type ActionItemPatch = Partial<Pick<ActionItem, 'owner' | 'due' | 'done'>>;

export const SummarySchema = z.object({
  meetingId: z.string(),
  text: z.string(),
  version: z.number().int().positive(),
  editedByUser: z.boolean(),
});
export type Summary = z.infer<typeof SummarySchema>;

export const ActivitySchema = z.object({
  id: z.string(),
  meetingId: z.string().nullable(),
  message: z.string(),
  at: z.iso.datetime(),
});
export type Activity = z.infer<typeof ActivitySchema>;

export const TranscriptLanguageSchema = z.enum(['auto', 'vi', 'en']);
export type TranscriptLanguage = z.infer<typeof TranscriptLanguageSchema>;

export const ProfileSchema = z.object({
  name: z.string().min(1),
  workspace: z.string().min(1),
  language: TranscriptLanguageSchema,
});
export type Profile = z.infer<typeof ProfileSchema>;

export const IntegrationIdSchema = z.enum([
  'google-calendar',
  'slack',
  'notion',
  'jira',
  'zoom',
  'microsoft-teams',
]);
export type IntegrationId = z.infer<typeof IntegrationIdSchema>;

export const AutomationSchema = z.object({
  enabled: z.boolean(),
  /** the post-meeting workflow's external step */
  jiraSync: z.enum(['ok', 'failed']),
});
export type Automation = z.infer<typeof AutomationSchema>;

/** Everything the local repository persists, versioned for migrations. */
export const WorkspaceDocumentSchema = z.object({
  version: z.literal(1),
  meetings: z.array(MeetingSchema),
  segments: z.array(SegmentSchema),
  actionItems: z.array(ActionItemSchema),
  summaries: z.array(SummarySchema),
  notes: z.record(z.string(), z.string()),
  activity: z.array(ActivitySchema),
  profile: ProfileSchema,
  connections: z.array(IntegrationIdSchema),
  automation: AutomationSchema,
});
export type WorkspaceDocument = z.infer<typeof WorkspaceDocumentSchema>;
