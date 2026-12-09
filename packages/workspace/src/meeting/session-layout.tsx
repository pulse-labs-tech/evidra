// The layout a meeting is worked in, while it is recorded and after: the
// transcript on the left, one panel of information beside it, and the rail of
// panel icons on the far right. One panel is open at a time; its icon again
// closes it, and the transcript takes the whole width.
// From `xl` the panel sits beside the transcript: its width eases open over
// 250 ms (ease-out-expo) while its content keeps a fixed 330 px, so nothing in
// it re-flows on the way. Narrower, it lies over the transcript, next to the
// rail. While it closes it keeps showing what it showed, so it never empties
// before it is gone; closed, it is inert (no focus, no screen reader).

import { buttonClass, cn, type Glyph, Icon } from '@evidra/ui';
import { type ReactNode, useId, useState } from 'react';

/**
 * The session's box: the window's height under the page's title, so the pill rests at its foot
 * and the transcript scrolls inside it, not the page (the phone's tab bar keeps its room).
 */
export const sessionBox =
  'h-[calc(100dvh-17rem)] min-h-[28rem] md:-mb-20 md:h-[calc(100dvh-12rem)]';
/** The same box under a meeting's taller header (back link, title, date and badges). */
export const meetingBox =
  'h-[calc(100dvh-21rem)] min-h-[28rem] md:-mb-20 md:h-[calc(100dvh-16rem)]';

export type SidePanel<Id extends string> = {
  id: Id;
  /** the word under the icon, also the panel's accessible name */
  label: string;
  icon: Glyph;
  content: ReactNode;
};

export function SessionLayout<Id extends string>({
  label,
  panels,
  open,
  onToggle,
  children,
  className,
}: {
  /** names the rail */
  label: string;
  /** in rail order */
  panels: readonly SidePanel<Id>[];
  /** the open panel; null: the transcript alone */
  open: Id | null;
  /** an icon was pressed: open its panel, or close it if it is the open one */
  onToggle: (id: Id) => void;
  /** the transcript column */
  children: ReactNode;
  className?: string;
}) {
  const panelId = useId();
  // what the panel shows: the open one, or while it closes, the one that was open
  const [shown, setShown] = useState(open);
  if (open !== null && open !== shown) setShown(open);
  const panel = panels.find((p) => p.id === shown);

  return (
    <div
      className={cn(
        'relative flex min-h-0 overflow-hidden rounded-lg border border-line bg-surface',
        className,
      )}
    >
      <div className="relative flex min-w-0 flex-1 flex-col">{children}</div>
      {panels.length > 0 && (
        <>
          <section
            id={panelId}
            aria-label={panel?.label}
            inert={open === null}
            className={cn(
              'absolute inset-y-0 right-16 z-20 overflow-hidden border-line bg-canvas transition-[width] duration-[250ms] ease-out-expo motion-reduce:transition-none xl:relative xl:right-auto xl:z-auto',
              open === null
                ? 'w-0'
                : 'w-[min(330px,calc(100%-4rem))] border-l shadow-menu xl:w-[330px] xl:shadow-none',
            )}
          >
            <div className="h-full w-[min(330px,calc(100vw-7rem))] overflow-y-auto overscroll-contain p-5 xl:w-[330px]">
              {panel?.content}
            </div>
          </section>
          <nav
            aria-label={label}
            className="flex w-16 shrink-0 flex-col items-center gap-1 overflow-y-auto border-l border-line py-2"
          >
            {panels.map((p) => {
              const on = p.id === open;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  aria-controls={panelId}
                  onClick={() => onToggle(p.id)}
                  className={cn(
                    buttonClass(),
                    'h-auto min-h-12 w-14 flex-col gap-1 px-0.5 py-1.5 text-center text-[11px] leading-tight',
                    on && 'bg-accent-subtle text-accent hover:bg-accent-subtle hover:text-accent',
                  )}
                >
                  <Icon name={p.icon} weight={on ? 'duotone' : 'regular'} className="h-5 w-5" />
                  {p.label}
                </button>
              );
            })}
          </nav>
        </>
      )}
    </div>
  );
}
