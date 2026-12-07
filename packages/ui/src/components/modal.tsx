import { type ReactNode, useLayoutEffect, useRef } from 'react';
import { Button } from './button';
import { Heading } from './heading';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';
import { usePresence } from '../lib/presence';

// Modal — ns-ui `dialog-emerge`: the panel grows out of the control that opened
// it (FLIP from the trigger rect, 440ms ease-out-expo, opacity 0.4 → 1) while
// the shade fades in over 240ms and the content fades in 120ms late; on close
// it returns into that control. Page scroll is locked with scrollbar-width
// compensation. The mobile variant rises as a bottom sheet over the viewport.
//
// Smoothness rules (why it is built this way):
// - The enter starts in a layout effect, so the first painted frame is already
//   the first frame of the animation (an effect would paint the final state
//   once, then jump back to the trigger).
// - The scroll lock lands before anything is measured, so the page reflows
//   once, before the animation's first frame, never during it.
// - Only transform and opacity animate (compositor-only), on WAAPI.
// - The close plays on the live dialog (usePresence), not a cloned copy, so
//   typed values and drawn pixels stay put and nothing heavy runs as it starts.
//   It is short and front-loaded (240ms ease-out-expo, content gone in 90ms),
//   the page is clickable at once and focus returns at once.
// - Reopening mid-close cancels the close and plays the enter again.

const SHEET_IN_MS = 420;
const ENTER_MS = 440;
const SHADE_IN_MS = 240;
const EXIT_MS = 240;
const SHADE_OUT_MS = 200;

/** The transform that maps the panel onto a trigger rect (or a small drop). */
const fromTrigger = (panel: DOMRect, trigger: Element | null) => {
  const t =
    trigger && trigger.isConnected && trigger !== document.body
      ? trigger.getBoundingClientRect()
      : null;
  return t && t.width > 0
    ? `translate(${t.left + t.width / 2 - (panel.left + panel.width / 2)}px, ${t.top + t.height / 2 - (panel.top + panel.height / 2)}px) scale(${Math.max(0.12, t.width / panel.width)}, ${Math.max(0.08, t.height / panel.height)})`
    : 'translateY(10px) scale(0.96)';
};

export function Modal({
  open = true,
  title,
  closeLabel,
  close,
  children,
  mobile = false,
}: {
  /** false plays the close and then unmounts; true (re)opens */
  open?: boolean;
  title: string;
  /** the name of the close button, in the app's language */
  closeLabel: string;
  close: () => void;
  children: ReactNode;
  mobile?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // the control that opened the dialog: the enter grows out of it, the exit
  // returns into it, and focus goes back to it
  const opener = useRef<HTMLElement | null>(null);
  // read when Escape arrives, so a new `close` each render never replays the enter
  const closeRef = useRef(close);
  useLayoutEffect(() => {
    closeRef.current = close;
  });

  const shadeRef = useRef<HTMLDivElement>(null);
  const present = usePresence(open, shadeRef, (shade) => {
    const panel = panelRef.current;
    const fade = shade.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: SHADE_OUT_MS,
      easing: 'ease-out',
      fill: 'forwards',
    });
    if (!panel) return fade;
    if (mobile)
      return panel.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], {
        duration: EXIT_MS,
        easing: EASE_OUT_EXPO,
        fill: 'forwards',
      });
    for (const child of Array.from(panel.children))
      child.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 90,
        easing: 'ease-out',
        fill: 'forwards',
      });
    return panel.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: fromTrigger(panel.getBoundingClientRect(), opener.current), opacity: 0 },
      ],
      { duration: EXIT_MS, easing: EASE_OUT_EXPO, fill: 'forwards' },
    );
  });

  // open (first mount, or reopened mid-close): lock, measure, animate, focus
  useLayoutEffect(() => {
    const shade = shadeRef.current;
    const panel = panelRef.current;
    if (!open || !shade || !panel) return;
    const active = document.activeElement as HTMLElement | null;
    if (active && !panel.contains(active)) opener.current = active;
    shade.inert = false;
    shade.style.pointerEvents = '';

    const b = document.body;
    const before = { overflow: b.style.overflow, padding: b.style.paddingRight };
    const gutter = window.innerWidth - document.documentElement.clientWidth;
    b.style.overflow = 'hidden';
    if (gutter > 0) b.style.paddingRight = `${gutter}px`;
    const unlock = () => {
      b.style.overflow = before.overflow;
      b.style.paddingRight = before.padding;
    };

    if (!reducedMotion()) {
      shade.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: SHADE_IN_MS,
        easing: 'ease-out',
      });
      if (mobile)
        panel.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
          duration: SHEET_IN_MS,
          easing: EASE_OUT_EXPO,
        });
      else {
        panel.animate(
          [
            { transform: fromTrigger(panel.getBoundingClientRect(), opener.current), opacity: 0.4 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: ENTER_MS, easing: EASE_OUT_EXPO },
        );
        for (const child of Array.from(panel.children))
          child.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 240,
            delay: 120,
            easing: EASE_OUT_EXPO,
            fill: 'backwards',
          });
      }
    }

    const list = () =>
      panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input, select, textarea, a[href]',
      );
    const firstField = panel.querySelector<HTMLElement>(
      'input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea',
    );
    (firstField ?? list()[0])?.focus({ preventScroll: true });

    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
      const nodes = list();
      if (e.key !== 'Tab' || !nodes.length) return;
      if (e.shiftKey && document.activeElement === nodes[0]) {
        e.preventDefault();
        nodes[nodes.length - 1]?.focus();
      }
      if (!e.shiftKey && document.activeElement === nodes[nodes.length - 1]) {
        e.preventDefault();
        nodes[0]?.focus();
      }
    };
    document.addEventListener('keydown', handle);

    return () => {
      document.removeEventListener('keydown', handle);
      // an enter cut short hands over to the exit
      for (const a of shade.getAnimations({ subtree: true })) a.cancel();
      unlock();
      // closing: the page under the fading shade takes input at once
      shade.inert = true;
      shade.style.pointerEvents = 'none';
      opener.current?.focus({ preventScroll: true });
    };
  }, [open, mobile, shadeRef]);

  if (!present) return null;
  return (
    <div
      ref={shadeRef}
      className={`${mobile ? 'items-end' : 'items-center p-4'} fixed inset-0 z-50 flex justify-center bg-overlay`}
      onMouseDown={(e) => e.currentTarget === e.target && close()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className={`${mobile ? 'max-h-[92%] rounded-t-xl pb-8' : 'max-h-[90dvh] rounded-xl'} w-full max-w-xl overflow-y-auto overscroll-contain border border-line bg-surface p-6 shadow-modal`}
      >
        {mobile && <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />}
        <div className="mb-5 flex items-center justify-between">
          <Heading>
            <span id="dialog-title">{title}</span>
          </Heading>
          <Button icon="close" aria-label={closeLabel} className="-mr-2" onClick={close} />
        </div>
        {children}
      </div>
    </div>
  );
}
