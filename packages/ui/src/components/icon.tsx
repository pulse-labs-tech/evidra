// Icon — the one seam between the app and its icon set. Screens name a Glyph
// (`<Icon name="home" />`); this file decides how it is drawn, so swapping or
// tuning the set never touches a call site.
// Drawn with Iconsax (iconsax.io, Vuesax, MIT): a 24-grid family with soft
// rounded corners and a 1.5 stroke, the set product designers reach for when
// they want something other than the Lucide / Phosphor default. `regular` is
// the Linear style everywhere; `duotone` is Bulk (a 40% fill under the solid
// shape) and marks a selected item, such as the current nav link; `fill` is
// Bold; `bold` is Linear with a 2 stroke, for a glyph that sits inside a small
// disc. Iconsax has no bare tick or cross, and its magnifier has a 2px handle
// that vanishes at 20px, so those three are drawn here on the same grid, cap
// and join. The components render plain SVG with no context, so an icon costs
// one element and no provider.
// No sparkle: it is the generic "AI" mark, so the assistant and the summary
// get a note and a question bubble instead.

import type { Icon as IconsaxIcon, IconProps } from 'iconsax-react';
import {
  Add,
  ArrowRight,
  ArrowRight2,
  Bookmark,
  Calendar,
  Clock,
  CloudConnection,
  Danger,
  DocumentText,
  Edit2,
  Element3,
  Element4,
  Export,
  Hierarchy,
  Home2,
  Import,
  Link2,
  MessageQuestion,
  Microphone2,
  Mobile,
  Moon,
  Note1,
  Notification,
  Pause,
  People,
  Play,
  Setting2,
  ShieldTick,
  SidebarLeft,
  Sun1,
  TextalignLeft,
  Trash,
} from 'iconsax-react';
import { cn } from '../lib/cn';

/** A glyph Iconsax does not have, on the same 24 grid, cap and join. */
function drawn(path: string): IconsaxIcon {
  return function Drawn({ variant: _variant, color = 'currentColor', size = 24, ...rest }) {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" {...rest}>
        <path
          d={path}
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  };
}

const GLYPHS = {
  phone: Mobile,
  home: Home2,
  meeting: Calendar,
  search: drawn('M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.35-4.35'),
  ask: MessageQuestion,
  summary: Note1,
  workflow: Hierarchy,
  integrations: Element3,
  settings: Setting2,
  bell: Notification,
  plus: Add,
  arrow: ArrowRight,
  chevron: ArrowRight2,
  clock: Clock,
  users: People,
  check: drawn('M5 12.5l4.5 4.5L19 7.5'),
  close: drawn('M6 6l12 12M18 6L6 18'),
  mic: Microphone2,
  upload: Export,
  download: Import,
  link: Link2,
  shield: ShieldTick,
  file: DocumentText,
  sun: Sun1,
  moon: Moon,
  panel: SidebarLeft,
  play: Play,
  pause: Pause,
  warning: Danger,
  cloud: CloudConnection,
  bookmark: Bookmark,
  edit: Edit2,
  trash: Trash,
  grid: Element4,
  list: TextalignLeft,
} satisfies Record<string, IconsaxIcon>;

export type Glyph = keyof typeof GLYPHS;
export type IconWeight = 'regular' | 'duotone' | 'fill' | 'bold';

const VARIANT: Record<IconWeight, IconProps['variant']> = {
  regular: 'Linear',
  duotone: 'Bulk',
  fill: 'Bold',
  bold: 'Linear',
};

export function Icon({
  name,
  weight = 'regular',
  className = '',
}: {
  name: Glyph;
  weight?: IconWeight;
  className?: string;
}) {
  const Drawn = GLYPHS[name];
  // the classes size it (they outrank the width/height attributes); CSS also
  // outranks the stroke-width attribute, which is how `bold` thickens a line
  return (
    <Drawn
      variant={VARIANT[weight]}
      color="currentColor"
      aria-hidden="true"
      className={cn('h-5 w-5 shrink-0', weight === 'bold' && '[&_path]:stroke-2', className)}
    />
  );
}
