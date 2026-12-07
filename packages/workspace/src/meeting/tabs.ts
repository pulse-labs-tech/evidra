import { z } from 'zod';

/** The meeting's sections, in tab order. The words on the tabs are `meetingMessages.tabs`. */
export const DetailTabSchema = z.enum([
  'overview',
  'transcript',
  'notes',
  'actions',
  'ask',
  'activity',
]);

export type DetailTab = z.infer<typeof DetailTabSchema>;

export const DETAIL_TABS: readonly DetailTab[] = DetailTabSchema.options;

/** the tabs beside the transcript, where "Transcript" is its own column */
export const SIDE_TABS: readonly DetailTab[] = DETAIL_TABS.filter((tab) => tab !== 'transcript');

/** Narrows a tab id reported by `Tabs` (a plain string) to a section; the transcript if unknown. */
export const toDetailTab = (value: string): DetailTab => {
  const parsed = DetailTabSchema.safeParse(value);
  return parsed.success ? parsed.data : 'transcript';
};
