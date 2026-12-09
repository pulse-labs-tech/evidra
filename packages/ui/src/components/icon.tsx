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
// Brand marks (the integrations: Jira, Linear, Notion, Slack, Telegram) are
// Simple Icons paths (simpleicons.org, CC0), drawn in the makers' own colours
// (the brand-* tokens, lifted on dark where a colour would vanish). With
// meeting covers they are the only hues besides the accent; a mark with no
// colour of its own (Notion) takes the text colour like every glyph.

import type { Icon as IconsaxIcon, IconProps } from 'iconsax-react';
import {
  Add,
  ArrowRight,
  ArrowRight2,
  Bookmark,
  Calendar,
  Clock,
  CloudConnection,
  Copy,
  Danger,
  DocumentText,
  Edit2,
  Element3,
  Element4,
  Export,
  Hierarchy,
  Home2,
  Import,
  InfoCircle,
  Link2,
  MessageQuestion,
  Microphone2,
  Mobile,
  Moon,
  More,
  Note1,
  Notification,
  Pause,
  People,
  Play,
  Setting2,
  ShieldTick,
  SidebarLeft,
  Sms,
  Sun1,
  TaskSquare,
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

/** One shape of a brand mark; `fill` is a fill-brand-* class, else the text colour. */
type Shape = { d: string; fill?: string };

/**
 * A brand mark: filled shapes on the 24 grid. Simple Icons marks run edge to
 * edge, so the box is widened by 2 on every side to sit on the same live area
 * as an Iconsax glyph (a 20px mark beside a 20px glyph reads the same size).
 */
function brand(...shapes: Shape[]): IconsaxIcon {
  return function Brand({ variant: _variant, color = 'currentColor', size = 24, ...rest }) {
    return (
      <svg viewBox="-2 -2 28 28" width={size} height={size} {...rest}>
        {shapes.map((shape) => (
          <path
            key={shape.d}
            d={shape.d}
            fill={shape.fill ? undefined : color}
            className={shape.fill}
          />
        ))}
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
  info: InfoCircle,
  task: TaskSquare,
  users: People,
  check: drawn('M5 12.5l4.5 4.5L19 7.5'),
  close: drawn('M6 6l12 12M18 6L6 18'),
  mic: Microphone2,
  upload: Export,
  download: Import,
  link: Link2,
  shield: ShieldTick,
  file: DocumentText,
  copy: Copy,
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
  more: More,
  grid: Element4,
  shuffle: drawn('M16 4h4v4M4 20 20 4M20 16v4h-4M14.5 14.5 20 20M4 4l5 5'),
  list: TextalignLeft,
  mail: Sms,
  jira: brand({
    d: 'M11.571 11.513H0a5.218 5.218 0 0 0 5.232 5.215h2.13v2.057A5.215 5.215 0 0 0 12.575 24V12.518a1.005 1.005 0 0 0-1.005-1.005zm5.723-5.756H5.736a5.215 5.215 0 0 0 5.215 5.214h2.129v2.058a5.218 5.218 0 0 0 5.215 5.214V6.758a1.001 1.001 0 0 0-1.001-1.001zM23.013 0H11.455a5.215 5.215 0 0 0 5.215 5.215h2.129v2.057A5.215 5.215 0 0 0 24 12.483V1.005A1.001 1.001 0 0 0 23.013 0Z',
    fill: 'fill-brand-jira',
  }),
  linear: brand({
    d: 'M2.886 4.18A11.982 11.982 0 0 1 11.99 0C18.624 0 24 5.376 24 12.009c0 3.64-1.62 6.903-4.18 9.105L2.887 4.18ZM1.817 5.626l16.556 16.556c-.524.33-1.075.62-1.65.866L.951 7.277c.247-.575.537-1.126.866-1.65ZM.322 9.163l14.515 14.515c-.71.172-1.443.282-2.195.322L0 11.358a12 12 0 0 1 .322-2.195Zm-.17 4.862 9.823 9.824a12.02 12.02 0 0 1-9.824-9.824Z',
    fill: 'fill-brand-linear',
  }),
  notion: brand({
    d: 'M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z',
  }),
  slack: brand(
    // four pairs (a dot and a bar), each in its colour
    {
      d: 'M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52z',
      fill: 'fill-brand-slack-red',
    },
    {
      d: 'M6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z',
      fill: 'fill-brand-slack-red',
    },
    {
      d: 'M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834z',
      fill: 'fill-brand-slack-blue',
    },
    {
      d: 'M8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z',
      fill: 'fill-brand-slack-blue',
    },
    {
      d: 'M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834z',
      fill: 'fill-brand-slack-green',
    },
    {
      d: 'M17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z',
      fill: 'fill-brand-slack-green',
    },
    {
      d: 'M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52z',
      fill: 'fill-brand-slack-yellow',
    },
    {
      d: 'M15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z',
      fill: 'fill-brand-slack-yellow',
    },
  ),
  telegram: brand(
    // the plane is a cut-out: a white disc under it shows it white, as Telegram draws it
    { d: 'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16Z', fill: 'fill-brand-on-telegram' },
    {
      d: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z',
      fill: 'fill-brand-telegram',
    },
  ),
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
