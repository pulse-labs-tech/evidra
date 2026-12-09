import { z } from 'zod';

/**
 * A meeting's panels, in the order of the rail beside the transcript; the words on them are
 * `meetingMessages.tabs`. `transcript` is no panel: the transcript alone, every panel closed.
 */
export const DetailTabSchema = z.enum([
  'ai',
  'notes',
  'overview',
  'actions',
  'activity',
  'info',
  'ask',
  'transcript',
]);

export type DetailTab = z.infer<typeof DetailTabSchema>;

export type DetailPanel = Exclude<DetailTab, 'transcript'>;

/** Narrows a tab id reported by a control (a plain string) to a section; the transcript if unknown. */
export const toDetailTab = (value: string): DetailTab => {
  const parsed = DetailTabSchema.safeParse(value);
  return parsed.success ? parsed.data : 'transcript';
};
