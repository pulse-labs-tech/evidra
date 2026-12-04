import type { Glyph } from '@evidra/ui';

/** The icon of where a meeting came from: its tag is "Recorded", "Uploaded" or a project name. */
export function sourceGlyph(tag: string): Glyph {
  if (tag === 'Recorded') return 'mic';
  if (tag === 'Uploaded') return 'upload';
  return 'file';
}
