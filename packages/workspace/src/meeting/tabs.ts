import { z } from 'zod';

export const DETAIL_TABS = {
  overview: 'Overview',
  transcript: 'Transcript',
  notes: 'Notes',
  actions: 'Actions',
  ask: 'Ask',
  activity: 'Activity',
} as const;

export type DetailTab = keyof typeof DETAIL_TABS;
export const DetailTabSchema = z.enum([
  'overview',
  'transcript',
  'notes',
  'actions',
  'ask',
  'activity',
]);

export const tabFromLabel = (label: string) =>
  (Object.keys(DETAIL_TABS) as DetailTab[]).find((k) => DETAIL_TABS[k] === label) ?? 'transcript';
