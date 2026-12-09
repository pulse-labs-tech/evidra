// Domain model. Every value that crosses a boundary (storage, IPC, network)
// is parsed with these schemas; the TypeScript types are inferred from them so
// the two can't drift.

import { z } from 'zod';

/**
 * How a meeting's generated cover is drawn once the person has chosen: a composition and a palette
 * (indexes into the ones the UI has) and a `variation` that re-rolls the shapes. A part left out
 * stays automatic, drawn from the meeting's id; a meeting with no `cover` is entirely automatic.
 */
export const MeetingCoverSchema = z.object({
  composition: z.number().int().min(0).max(15).optional(),
  palette: z.number().int().min(0).max(15).optional(),
  variation: z.number().int().min(0).max(1_000_000).optional(),
});
export type MeetingCoverStyle = z.infer<typeof MeetingCoverSchema>;

export const MeetingSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  tag: z.string(),
  startedAt: z.iso.datetime(),
  durationMinutes: z.number().int().positive(),
  participants: z.array(z.string().min(1)),
  shared: z.boolean(),
  /** the language it was transcribed in (a code of SPEECH_LANGUAGES), set on device; sample data has none */
  language: z.string().min(2).optional(),
  /** the cover as the person chose it; none: drawn automatically */
  cover: MeetingCoverSchema.optional(),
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

/**
 * The languages a transcript can be made in: Whisper's own codes (ISO 639-1), the ones most
 * meetings are held in. Their names are never written here: `languageName` asks Intl, in the
 * language the app is in. `vi` and `en` come first, the rest follow by how widely they are spoken.
 */
export const SPEECH_LANGUAGES = [
  'vi',
  'en',
  'zh',
  'ja',
  'ko',
  'th',
  'id',
  'ms',
  'tl',
  'hi',
  'fr',
  'de',
  'es',
  'pt',
  'it',
  'nl',
  'pl',
  'ru',
  'uk',
  'tr',
  'ar',
  'he',
  'fa',
  'sv',
  'da',
  'no',
  'fi',
  'cs',
  'ro',
  'hu',
  'el',
] as const;

/** `auto`: the engine listens to the start of the recording and picks one of its languages. */
export const TranscriptLanguageSchema = z.enum(['auto', ...SPEECH_LANGUAGES]);
export type TranscriptLanguage = z.infer<typeof TranscriptLanguageSchema>;

/** The second language of a meeting: one of the speech languages, or `none`. */
export const SubLanguageSchema = z.enum(['none', ...SPEECH_LANGUAGES]);
export type SubLanguage = z.infer<typeof SubLanguageSchema>;

export const ProfileSchema = z.object({
  name: z.string().min(1),
  workspace: z.string().min(1),
  /** the main language of meetings: what the engine is told to listen for (or `auto`) */
  language: TranscriptLanguageSchema,
  /** the language words are mixed in from; a profile saved before it existed has none set */
  subLanguage: SubLanguageSchema.optional(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const IntegrationIdSchema = z.enum([
  'google-calendar',
  'slack',
  'notion',
  'jira',
  'zoom',
  'microsoft-teams',
  'linear',
  'telegram',
  'email',
]);
export type IntegrationId = z.infer<typeof IntegrationIdSchema>;

export const WorkflowActionSchema = z.enum(['create-tasks', 'send-summary']);
export type WorkflowAction = z.infer<typeof WorkflowActionSchema>;

/** One step the user set up to run after they confirm a meeting's action items. */
export const WorkflowStepSchema = z.object({
  id: z.string().min(1),
  action: WorkflowActionSchema,
  destination: IntegrationIdSchema,
  enabled: z.boolean(),
});
export type WorkflowStep = z.infer<typeof WorkflowStepSchema>;

/** The product definition's example: tasks to Jira, the summary to Telegram. */
export const defaultAfterConfirm = (): WorkflowStep[] => [
  { id: 'tasks', action: 'create-tasks', destination: 'jira', enabled: true },
  { id: 'summary', action: 'send-summary', destination: 'telegram', enabled: true },
];

export const AutomationSchema = z.object({
  /** whether the workflow runs; nothing can run until AI and integrations are connected */
  enabled: z.boolean(),
  /**
   * The steps after "Confirm action items", in order, as the user set them up. A document
   * an older version stored has none and gets the example (its `jiraSync` field is dropped).
   */
  afterConfirm: z.array(WorkflowStepSchema).max(20).default(defaultAfterConfirm),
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
