// Bordered surface card — the base container for content blocks — and the
// two interaction patterns for large clickable surfaces, which must not use
// button styling (a whole card shrinking on press, or a hover fill whose
// corners poke past the card's rounded border, both read as broken):
// - `cardLink`: a standalone clickable card; hover darkens the border and
//   tints the fill, focus shows an offset ring
// - `listRow`: a row inside a `Panel` with `overflow-hidden`; hover tints the
//   row, focus shows an inset ring so the panel never clips it

import { type ReactNode } from 'react';
import { cn } from '../lib/cn';

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn(`min-w-0 rounded-lg border border-line bg-surface`, className)}>
      {children}
    </section>
  );
}

export const cardLink =
  'block min-w-0 rounded-lg border border-line bg-surface text-left outline-none transition-[border-color,background-color,box-shadow] duration-150 ease-out hover:border-line-strong hover:bg-subtle/50 focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none';

/**
 * A clickable picture card (cover on top, text beneath, no border around the
 * whole): `group` so the cover can react to hover, the focus ring goes round
 * the whole card, and pressing never scales it.
 */
export const coverLink =
  'group block min-w-0 rounded-2xl text-left outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-4 focus-visible:ring-offset-canvas';

export const listRow =
  'block w-full text-left outline-none transition-colors duration-150 ease-out hover:bg-subtle/60 focus-visible:bg-subtle/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus motion-reduce:transition-none';

/** The chevron that slides 2px right while its card or row is hovered. */
export const chevronNudge =
  'shrink-0 text-secondary transition-[translate,color] duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transition-none';
