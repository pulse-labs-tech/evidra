import { type FocusEvent as ReactFocusEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';

// Tooltip — ns-ui `tooltip-delay-group`. One shared, imperative tooltip that
// reads as something the trigger extrudes: its 1px border traces out of the
// edge facing the trigger (that edge grows from its centre over 70ms, the two
// edges meeting it shoot out from the shared corners ~42ms later, the far edge
// closes the loop by ~150ms) and the label settles in 80ms after the trace
// starts, nudged 3px from the trigger side. Delay group: a cold open waits
// 500ms; within 300ms of the last close another trigger opens instantly, so
// sweeping across a toolbar hands off with no re-wait. Visual only (the
// trigger's aria-label already names it), skipped for touch, shown for keyboard
// focus, and dismissed on press, scroll or Escape. It opens below its trigger by
// default; a rail of icons down the screen's edge opens it to the right, and the
// trace then runs out of the edge facing the icon.
//
// Evidra's addition, the hand-off: within the delay group the tooltip does not
// close and re-trace on the next trigger. It glides there (position and size on
// a soft spring, 260ms) and its label rolls like an odometer in the direction
// of travel: the old word leaves blurring out one way while the new one arrives
// from the other, clipped to the box. Sweeping down the sidebar rail reads as
// one object following the pointer. The cold open keeps ns-ui's trace and
// timings; its label also comes in from a 2px blur. Reduced motion: no glide,
// no roll, no trace.

/** Which side of its trigger the tooltip opens on (it flips when there is no room). */
export type TooltipSide = 'bottom' | 'top' | 'right' | 'left';

/** A soft spring (about 3% overshoot), sampled for CSS `linear()`. */
const GLIDE =
  'linear(0, 0.1 4%, 0.34 9.5%, 0.62 16%, 0.83 23%, 0.95 30%, 1.02 38%, 1.03 46%, 1.015 57%, 1.004 72%, 1)';

type Placement = { x: number; y: number; w: number; h: number; placed: TooltipSide };

const tooltip = (() => {
  let root: HTMLDivElement | null = null;
  /** clips the words, so a roll never spills past the border */
  let label: HTMLSpanElement | null = null;
  /** the words on show */
  let words: HTMLSpanElement | null = null;
  /** where the tooltip last was: a hand-off glides from here */
  let last: Placement | null = null;
  let edges: HTMLSpanElement[] = [];
  let owner: HTMLElement | null = null;
  let timer = 0;
  let lastClose = -Infinity;
  const build = () => {
    if (root) return root;
    root = document.createElement('div');
    root.setAttribute('aria-hidden', 'true');
    // parked off-flow and hidden until the first reveal styles it
    root.className = 'pointer-events-none fixed left-0 top-0';
    root.style.visibility = 'hidden';
    root.innerHTML =
      `<span class="absolute inset-0 bg-surface shadow-menu"></span>` +
      `<span class="absolute inset-x-0 top-0 h-px bg-line-strong"></span><span class="absolute inset-x-0 bottom-0 h-px bg-line-strong"></span>` +
      `<span class="absolute inset-y-0 left-0 w-px bg-line-strong"></span><span class="absolute inset-y-0 right-0 w-px bg-line-strong"></span>` +
      `<span class="relative block overflow-hidden"><span class="block"></span></span>`;
    const parts = Array.from(root.children) as HTMLSpanElement[];
    edges = parts.slice(1, 5);
    label = parts[5] ?? null;
    words = (label?.firstElementChild as HTMLSpanElement | null) ?? null;
    document.body.appendChild(root);
    const dismiss = () => hide(true);
    window.addEventListener('scroll', dismiss, true);
    document.addEventListener('pointerdown', dismiss, true);
    document.addEventListener('keydown', (e) => e.key === 'Escape' && dismiss());
    return root;
  };
  // the tooltip takes its trigger's colour scheme (it is portalled to <body>)
  const skin = (el: HTMLElement, target: HTMLElement, text: string) => {
    el.className = `${getComputedStyle(target).colorScheme.includes('dark') ? 'scheme-dark' : 'scheme-light'} pointer-events-none fixed left-0 top-0 z-[110] whitespace-nowrap px-2 py-1 font-sans text-xs font-medium text-ink`;
    words!.textContent = text;
  };
  const reveal = (target: HTMLElement, text: string, side: TooltipSide, warm: boolean) => {
    const el = build();
    // a fade-out still running from the last close would dim the hand-off
    for (const a of el.getAnimations()) a.cancel();
    const before = words!.textContent ?? '';
    owner = target;
    skin(el, target, text);
    el.style.visibility = 'visible';
    // on the requested side of the trigger, flipped to the other when there is
    // no room; clamped to the viewport along the edge it sits against
    const r = target.getBoundingClientRect();
    const w = el.offsetWidth,
      h = el.offsetHeight;
    const gap = 8;
    const clamp = (v: number, size: number, room: number) =>
      Math.round(Math.max(6, Math.min(v, room - size - 6)));
    const vertical = side === 'bottom' || side === 'top';
    const fits = vertical
      ? side === 'bottom'
        ? r.bottom + gap + h < window.innerHeight
        : r.top - gap - h > 0
      : side === 'right'
        ? r.right + gap + w < window.innerWidth
        : r.left - gap - w > 0;
    // the side the tooltip really takes, after the flip
    const placed: TooltipSide = fits
      ? side
      : ({ bottom: 'top', top: 'bottom', right: 'left', left: 'right' } as const)[side];
    const x = vertical
      ? clamp(r.left + r.width / 2 - w / 2, w, window.innerWidth)
      : Math.round(placed === 'right' ? r.right + gap : r.left - gap - w);
    const y = vertical
      ? Math.round(placed === 'bottom' ? r.bottom + gap : r.top - gap - h)
      : clamp(r.top + r.height / 2 - h / 2, h, window.innerHeight);
    el.style.transform = `translate(${x}px, ${y}px)`;
    const from = last;
    last = { x, y, w, h, placed };
    if (reducedMotion()) return;
    if (warm && from && from.placed === placed) return glide(el, from, last, before, text);
    const [top, bottom, left, right] = edges as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    // the edge against the trigger traces first, then the two beside it from the
    // corners it shares, then the far edge closes the loop
    const facing = { bottom: top, top: bottom, right: left, left: right }[placed];
    const far = { bottom: bottom, top: top, right: right, left: left }[placed];
    const beside = placed === 'bottom' || placed === 'top' ? [left, right] : [top, bottom];
    const scale = placed === 'bottom' || placed === 'top' ? 'scaleX' : 'scaleY';
    const sideScale = scale === 'scaleX' ? 'scaleY' : 'scaleX';
    const seam = { bottom: 'top', top: 'bottom', right: 'left', left: 'right' }[placed];
    const ease = EASE_OUT_EXPO;
    el.firstElementChild!.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 110,
      delay: 40,
      easing: ease,
      fill: 'backwards',
    });
    facing.animate([{ transform: `${scale}(0)` }, { transform: `${scale}(1)` }], {
      duration: 70,
      easing: ease,
      fill: 'backwards',
    });
    for (const edge of beside)
      edge.animate(
        [
          { transform: `${sideScale}(0)`, transformOrigin: seam },
          { transform: `${sideScale}(1)`, transformOrigin: seam },
        ],
        { duration: 70, delay: 42, easing: ease, fill: 'backwards' },
      );
    far.animate([{ transform: `${scale}(0)` }, { transform: `${scale}(1)` }], {
      duration: 60,
      delay: 90,
      easing: ease,
      fill: 'backwards',
    });
    // the label settles in from the trigger's side
    const nudge = {
      bottom: 'translateY(-3px)',
      top: 'translateY(3px)',
      right: 'translateX(-3px)',
      left: 'translateX(3px)',
    }[placed];
    label!.animate(
      [
        { opacity: 0, transform: nudge, filter: 'blur(2px)' },
        { opacity: 1, transform: 'none', filter: 'none' },
      ],
      {
        duration: 130,
        delay: 80,
        easing: ease,
        fill: 'backwards',
      },
    );
  };
  /** The hand-off: slide and resize to the next trigger, rolling the words the way it moves. */
  const glide = (el: HTMLElement, from: Placement, to: Placement, before: string, text: string) => {
    el.animate(
      [
        {
          transform: `translate(${from.x}px, ${from.y}px)`,
          width: `${from.w}px`,
          height: `${from.h}px`,
        },
        { transform: `translate(${to.x}px, ${to.y}px)`, width: `${to.w}px`, height: `${to.h}px` },
      ],
      { duration: 260, easing: GLIDE },
    );
    if (before === text) return;
    // a stack of triggers (the rail) rolls up or down; a row rolls sideways
    const stacked = to.placed === 'right' || to.placed === 'left';
    const travel = Math.sign(stacked ? to.y - from.y : to.x - from.x) || 1;
    const shift = (px: number) => (stacked ? `translateY(${px}px)` : `translateX(${px}px)`);
    for (const old of label!.querySelectorAll('[data-leaving]')) old.remove();
    const leaving = document.createElement('span');
    leaving.dataset.leaving = '';
    leaving.className = 'absolute left-0 top-0 block';
    leaving.textContent = before;
    label!.appendChild(leaving);
    leaving
      .animate(
        [
          { opacity: 1, transform: 'none', filter: 'none' },
          { opacity: 0, transform: shift(-8 * travel), filter: 'blur(3px)' },
        ],
        { duration: 170, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
      )
      .finished.then(
        () => leaving.remove(),
        () => leaving.remove(),
      );
    words!.animate(
      [
        { opacity: 0, transform: shift(8 * travel), filter: 'blur(3px)' },
        { opacity: 1, transform: 'none', filter: 'none' },
      ],
      { duration: 240, delay: 40, easing: EASE_OUT_EXPO, fill: 'backwards' },
    );
  };
  const hide = (instant = false) => {
    window.clearTimeout(timer);
    if (!root || !owner) return;
    owner = null;
    lastClose = performance.now();
    if (instant || reducedMotion()) {
      root.style.visibility = 'hidden';
      return;
    }
    const el = root;
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: 'ease-in' }).finished.then(
      () => {
        if (!owner) el.style.visibility = 'hidden';
      },
      () => {},
    );
  };
  return {
    show(target: HTMLElement, text: string, side: TooltipSide) {
      // build (and wire the press/scroll/Escape dismissers) before the delay
      // starts: a press during the very first cold delay must cancel it, or
      // the tooltip opens late with a label the press already made stale
      build();
      window.clearTimeout(timer);
      if (owner === target) return;
      const warm = owner !== null || performance.now() - lastClose < 300;
      if (warm) reveal(target, text, side, true);
      else
        timer = window.setTimeout(
          () => target.isConnected && reveal(target, text, side, false),
          500,
        );
    },
    hide(target: HTMLElement) {
      if (owner === target || owner === null) hide();
    },
    /** re-label (and re-skin) the open tooltip if `target` owns it */
    retitle(target: HTMLElement, text: string) {
      if (owner === target && root) skin(root, target, text);
    },
  };
})();

/** Keeps an open tooltip current when its trigger changes what it does (a
 *  toggle pressed from the keyboard stays focused, so its tip stays open). */
export const retitleTooltip = (target: HTMLElement | null, text: string) => {
  if (target) tooltip.retitle(target, text);
};

/** Spread onto any icon-only control to give it the shared tooltip. */
export function tooltipProps(
  text: string | undefined,
  when: (el: HTMLElement) => boolean = () => true,
  side: TooltipSide = 'bottom',
) {
  const on = (el: HTMLElement) => !!text && when(el);
  return {
    onPointerEnter: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'touch' && on(e.currentTarget))
        tooltip.show(e.currentTarget, text!, side);
    },
    onPointerLeave: (e: ReactPointerEvent<HTMLElement>) => tooltip.hide(e.currentTarget),
    onFocus: (e: ReactFocusEvent<HTMLElement>) => {
      if (e.currentTarget.matches(':focus-visible') && on(e.currentTarget))
        tooltip.show(e.currentTarget, text!, side);
    },
    onBlur: (e: ReactFocusEvent<HTMLElement>) => tooltip.hide(e.currentTarget),
  };
}
