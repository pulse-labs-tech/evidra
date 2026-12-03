// Icon — the one seam between the app and its icon set. Screens name a Glyph
// (`<Icon name="home" />`); this file decides how it is drawn, so swapping or
// tuning the set never touches a call site.
// Drawn with Phosphor (phosphor-icons.com, MIT): one consistent 256-grid
// family with round caps and joins. `regular` everywhere by default; `duotone`
// (the regular outline over a 20%-opacity fill of the same colour) marks a
// selected item, such as the current nav link; `fill` and `bold` are there for
// emphasis. The SSR build is used because it renders plain SVG with no React
// context, so an icon costs one element and no provider.

import type { Icon as PhosphorIcon, IconWeight } from '@phosphor-icons/react';
import {
  ArrowRight,
  Bell,
  BookmarkSimple,
  CalendarDots,
  CaretRight,
  Check,
  Clock,
  CloudCheck,
  DeviceMobile,
  FileText,
  GearSix,
  House,
  LinkSimple,
  MagnifyingGlass,
  Microphone,
  Moon,
  Pause,
  PencilSimple,
  Play,
  Plus,
  ShieldCheck,
  SidebarSimple,
  Sparkle,
  SquaresFour,
  Sun,
  Trash,
  TreeStructure,
  UploadSimple,
  Users,
  Warning,
  X,
} from '@phosphor-icons/react/ssr';
import { cn } from '../lib/cn';

const GLYPHS = {
  phone: DeviceMobile,
  home: House,
  meeting: CalendarDots,
  search: MagnifyingGlass,
  spark: Sparkle,
  workflow: TreeStructure,
  integrations: SquaresFour,
  settings: GearSix,
  bell: Bell,
  plus: Plus,
  arrow: ArrowRight,
  chevron: CaretRight,
  clock: Clock,
  users: Users,
  check: Check,
  close: X,
  mic: Microphone,
  upload: UploadSimple,
  link: LinkSimple,
  shield: ShieldCheck,
  file: FileText,
  sun: Sun,
  moon: Moon,
  panel: SidebarSimple,
  play: Play,
  pause: Pause,
  warning: Warning,
  cloud: CloudCheck,
  bookmark: BookmarkSimple,
  edit: PencilSimple,
  trash: Trash,
} satisfies Record<string, PhosphorIcon>;

export type Glyph = keyof typeof GLYPHS;
export type { IconWeight };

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
  // the classes size it (they outrank the width/height attributes)
  return <Drawn weight={weight} aria-hidden="true" className={cn('h-5 w-5 shrink-0', className)} />;
}
