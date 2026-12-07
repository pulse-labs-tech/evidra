// SourceCitation — ns-ui `citation-inline-card`. One monochrome footnote pill in
// the text flow (mono label, `·N` when several sources back the claim). It
// opens a single bordered card — not one popover per source — with a `1 / N`
// readout, Previous/Next (only when N > 1), close, the source title, a
// 3-line-clamped excerpt and an action. The card is portaled and fixed, placed
// from the pill's rect on open, on every step and on scroll/resize, flipped
// above when there is no room and clamped to the viewport, so overflow-hidden
// ancestors never clip it. Focus moves into the card; ←/→ page, Esc closes and
// returns focus; each step is announced ("Source 2 of 3").
// Motion: opens with opacity + scale 0.96 → 1 over 160ms ease-out-expo from the
// pill edge, started before the first paint (a layout effect) so it never
// flashes its final state first; closes with the reverse over 120ms on the
// live card (usePresence), click-through while it fades.

import {
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './icon';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';
import { usePresence } from '../lib/presence';

export type CitationSource = { id: string; title: string; excerpt: string };

/** What the pill and its card say to a screen reader, in the app's language. */
export type CitationLabels = {
  /** the pill's name: "Source 02:34" or "Source 02:34, 3 sources" */
  pill: (label: string, count: number) => string;
  /** the card's name: "Source" */
  card: string;
  previous: string;
  next: string;
  close: string;
  /** announced as the card steps through sources: "Source 2 of 3" */
  position: (index: number, count: number) => string;
};

const iconButton =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';

export function SourceCitation({
  label,
  sources,
  labels,
  actionLabel,
  onAction,
}: {
  /** text on the pill, e.g. a timestamp or hostname */
  label: string;
  sources: CitationSource[];
  labels: CitationLabels;
  /** the card's action ("Open source"); needed when there is an `onAction` */
  actionLabel?: string;
  /** called with the source on display; the card closes first */
  onAction?: (source: CitationSource) => void;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [dark, setDark] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const present = usePresence(open, card, (c) => {
    c.style.pointerEvents = 'none';
    return c.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scale(0.96)' },
      ],
      { duration: 120, easing: 'ease-out', fill: 'forwards' },
    );
  });
  const id = useId();
  const count = sources.length;
  const source = sources[Math.min(index, count - 1)];

  const show = () => {
    if (!trigger.current) return;
    setDark(getComputedStyle(trigger.current).colorScheme.includes('dark'));
    setIndex(0);
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus({ preventScroll: true });
  };
  const step = (delta: number) => setIndex((i) => (i + delta + count) % count);

  // placement — re-measured on every step because the excerpt changes the height
  useLayoutEffect(() => {
    const t = trigger.current;
    const c = card.current;
    if (!open || !t || !c) return;
    const place = () => {
      const r = t.getBoundingClientRect();
      const h = c.offsetHeight;
      const w = c.offsetWidth;
      const below = window.innerHeight - r.bottom >= h + 12 || r.top < h + 12;
      c.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8))}px`;
      c.style.top = `${below ? r.bottom + 6 : r.top - h - 6}px`;
      c.style.transformOrigin = below ? 'top' : 'bottom';
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open, index, card]);

  // entrance (before paint), focus into the card, close on an outside press
  useLayoutEffect(() => {
    const t = trigger.current;
    const c = card.current;
    if (!open || !t || !c) return;
    if (!reducedMotion())
      c.animate(
        [
          { opacity: 0, transform: 'scale(0.96)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 160,
          easing: EASE_OUT_EXPO,
        },
      );
    c.focus({ preventScroll: true });
    const away = (e: PointerEvent) => {
      if (!c.contains(e.target as Node) && !t.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', away, true);
    return () => document.removeEventListener('pointerdown', away, true);
  }, [open, card]);

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.nativeEvent.stopPropagation(); // don't also close a surrounding dialog
      close();
    } else if (count > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    }
  };
  // tabbing out of the card closes it
  const onBlur = (e: ReactFocusEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && !card.current?.contains(next) && next !== trigger.current) close(false);
  };

  if (!source) return null;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${id}-card` : undefined}
        aria-label={labels.pill(label, count)}
        onClick={() => (open ? close() : show())}
        className="relative mx-0.5 inline-flex -translate-y-1 items-center gap-0.5 rounded-full border border-accent/20 bg-accent-subtle px-1.5 align-baseline font-mono text-[10px] font-medium leading-4 text-accent transition-colors before:absolute before:-inset-x-1.5 before:-inset-y-3 before:content-[''] hover:border-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus aria-expanded:border-action aria-expanded:bg-action aria-expanded:text-on-action"
      >
        {label}
        {count > 1 && <span className="opacity-60">·{count}</span>}
      </button>
      {present &&
        createPortal(
          <div
            ref={card}
            id={`${id}-card`}
            role="dialog"
            aria-label={labels.card}
            tabIndex={-1}
            onKeyDown={onKey}
            onBlur={onBlur}
            className={`${dark ? 'scheme-dark' : 'scheme-light'} fixed z-[100] w-80 max-w-[calc(100vw-16px)] rounded-lg border border-line bg-surface p-4 font-sans text-sm text-ink shadow-menu outline-none`}
          >
            <div className="-mr-2 -mt-2 mb-2 flex items-center gap-1">
              <span className="mr-1 font-mono text-xs text-secondary">
                {index + 1} / {count}
              </span>
              {count > 1 && (
                <>
                  <button
                    type="button"
                    aria-label={labels.previous}
                    onClick={() => step(-1)}
                    className={iconButton}
                  >
                    <Icon name="chevron" className="h-4 w-4 rotate-180" />
                  </button>
                  <button
                    type="button"
                    aria-label={labels.next}
                    onClick={() => step(1)}
                    className={iconButton}
                  >
                    <Icon name="chevron" className="h-4 w-4" />
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label={labels.close}
                onClick={() => close()}
                className={`${iconButton} ml-auto`}
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            <p className="font-medium">{source.title}</p>
            <p className="mt-1.5 line-clamp-3 leading-6 text-secondary">{source.excerpt}</p>
            {onAction && (
              <button
                type="button"
                onClick={() => {
                  close(false);
                  onAction(source);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {actionLabel} <Icon name="arrow" className="h-3.5 w-3.5" />
              </button>
            )}
            <span role="status" aria-live="polite" className="sr-only">
              {labels.position(index + 1, count)}
            </span>
          </div>,
          document.body,
        )}
    </>
  );
}
