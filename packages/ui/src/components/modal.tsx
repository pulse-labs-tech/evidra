import { type ReactNode, useEffect, useRef } from 'react';
import { Button } from './button';
import { Heading } from './heading';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';

// Modal — ns-ui `dialog-emerge`: the panel grows out of the control that opened
// it (FLIP from the trigger rect measured at open), content fades in slightly
// late, page scroll is locked with scrollbar-width compensation. The mobile
// variant rises as a bottom sheet.
export function Modal({
  title,
  close,
  children,
  mobile = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  mobile?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const previous = document.activeElement as HTMLElement | null;
    const list = () =>
      panel.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input, select, textarea, a[href]',
      );
    const firstField = panel.querySelector<HTMLElement>(
      'input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea',
    );
    (firstField ?? list()[0])?.focus({ preventScroll: true });
    if (!reducedMotion()) {
      if (mobile)
        panel.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
          duration: 420,
          easing: EASE_OUT_EXPO,
        });
      else {
        const d = panel.getBoundingClientRect();
        const t = previous && previous !== document.body ? previous.getBoundingClientRect() : null;
        const from =
          t && t.width > 0
            ? `translate(${t.left + t.width / 2 - (d.left + d.width / 2)}px, ${t.top + t.height / 2 - (d.top + d.height / 2)}px) scale(${Math.max(0.12, t.width / d.width)}, ${Math.max(0.08, t.height / d.height)})`
            : 'translateY(10px) scale(0.96)';
        panel.animate(
          [
            { transform: from, opacity: 0.4 },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 440, easing: EASE_OUT_EXPO },
        );
        Array.from(panel.children).forEach((c) =>
          (c as HTMLElement).animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 240,
            delay: 120,
            easing: EASE_OUT_EXPO,
            fill: 'backwards',
          }),
        );
      }
    }
    let unlock = () => {};
    if (!mobile) {
      const b = document.body;
      const before = { overflow: b.style.overflow, padding: b.style.paddingRight };
      const gutter = window.innerWidth - document.documentElement.clientWidth;
      b.style.overflow = 'hidden';
      if (gutter > 0) b.style.paddingRight = `${gutter}px`;
      unlock = () => {
        b.style.overflow = before.overflow;
        b.style.paddingRight = before.padding;
      };
    }
    const handle = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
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
    // Exit — the dialog returns into the control that opened it. React has
    // already removed the real nodes when this cleanup runs, so a detached
    // clone plays the close; the close is timer-driven (a throttled tab can't
    // strand it) and inert, so it never catches a click or a focus.
    const shade = panel.parentElement;
    const host = shade?.parentElement;
    const playExit = () => {
      if (panel.isConnected || !shade || !host?.isConnected || reducedMotion()) return; // StrictMode re-run, or the whole app went away
      const ghost = shade.cloneNode(true) as HTMLElement;
      ghost.classList.remove('animate-overlay-in');
      ghost.inert = true;
      ghost.setAttribute('aria-hidden', 'true');
      host.appendChild(ghost);
      const p = ghost.firstElementChild as HTMLElement;
      p.scrollTop = panel.scrollTop;
      const dur = 300;
      const easeIn = 'cubic-bezier(0.7, 0, 0.84, 0)';
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: dur,
        easing: 'ease-in',
        fill: 'forwards',
      });
      if (mobile)
        p.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], {
          duration: dur,
          easing: easeIn,
          fill: 'forwards',
        });
      else {
        const d = p.getBoundingClientRect();
        const t =
          previous?.isConnected && previous !== document.body
            ? previous.getBoundingClientRect()
            : null;
        const to =
          t && t.width > 0
            ? `translate(${t.left + t.width / 2 - (d.left + d.width / 2)}px, ${t.top + t.height / 2 - (d.top + d.height / 2)}px) scale(${Math.max(0.12, t.width / d.width)}, ${Math.max(0.08, t.height / d.height)})`
            : 'translateY(10px) scale(0.96)';
        Array.from(p.children).forEach((c) =>
          (c as HTMLElement).animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 110,
            easing: 'ease-in',
            fill: 'forwards',
          }),
        );
        p.animate(
          [
            { transform: 'none', opacity: 1 },
            { transform: to, opacity: 0.3 },
          ],
          { duration: dur, easing: easeIn, fill: 'forwards' },
        );
      }
      window.setTimeout(() => ghost.remove(), dur + 40);
    };
    return () => {
      document.removeEventListener('keydown', handle);
      unlock();
      playExit();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      className={`${mobile ? 'absolute items-end' : 'fixed items-center p-4'} inset-0 z-50 flex justify-center bg-overlay animate-overlay-in motion-reduce:animate-none`}
      onMouseDown={(e) => e.currentTarget === e.target && close()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className={`${mobile ? 'max-h-[92%] rounded-t-2xl pb-8' : 'max-h-[90dvh] rounded-2xl'} w-full max-w-xl overflow-y-auto overscroll-contain border border-line bg-surface p-6 shadow-2xl shadow-slate-950/20`}
      >
        {mobile && <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />}
        <div className="mb-5 flex items-center justify-between">
          <Heading>
            <span id="dialog-title">{title}</span>
          </Heading>
          <Button icon="close" aria-label="Close dialog" className="-mr-2" onClick={close} />
        </div>
        {children}
      </div>
    </div>
  );
}
