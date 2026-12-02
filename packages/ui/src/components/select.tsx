// Select — a styled listbox that drops in for <select>: it reads its <option>
// children and calls onChange({ target: { value } }). The panel is portaled
// (scroll containers and dialogs never clip it), flips above the trigger when
// there is no room below, and opens with the ns-ui `select-caustic` motion:
// opacity + 4px slide + scale 0.97 → 1 over 160ms ease-out-expo from the
// trigger edge. (The caustic light layer itself was dropped in design review:
// it muddied the surface colour.) It closes with the same move reversed over
// 120ms on the live panel (usePresence), click-through while it fades.
// Keyboard: ↑/↓, Home/End, type-ahead,
// Enter/Space to pick, Esc/Tab to close; the trigger keeps focus throughout
// (aria-activedescendant).

import {
  Children,
  isValidElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../lib/cn';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';
import { usePresence } from '../lib/presence';
import { Icon } from './icon';

/** The panel's resting offset toward its trigger edge (above or below). */
const tucked = (up: boolean) => `translateY(${up ? 4 : -4}px) scale(0.97)`;

export type SelectChange = { target: { value: string } };

const textOf = (n: ReactNode): string =>
  Array.isArray(n) ? n.map(textOf).join('') : n == null || typeof n === 'boolean' ? '' : String(n);

export function Select({
  value,
  defaultValue,
  onChange,
  children,
  className = '',
  disabled,
  name,
  ...rest
}: {
  value?: string;
  defaultValue?: string;
  onChange?: (e: SelectChange) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  /** submits the value with its <form>, like a native select */
  name?: string;
  id?: string;
  'aria-label'?: string;
}) {
  const options = Children.toArray(children).flatMap((c) =>
    isValidElement<{ value?: string; children?: ReactNode }>(c)
      ? [{ value: String(c.props.value ?? textOf(c.props.children)), label: c.props.children }]
      : [],
  );
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? '');
  const current = value ?? inner;
  const selected = Math.max(
    0,
    options.findIndex((o) => o.value === current),
  );
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selected);
  const trigger = useRef<HTMLButtonElement>(null);
  const placedUp = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const present = usePresence(open, panel, (p) => {
    p.style.pointerEvents = 'none';
    return p.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: tucked(placedUp.current) },
      ],
      { duration: 120, easing: 'ease-out', fill: 'forwards' },
    );
  });
  const id = useId();

  const show = (i = selected) => {
    if (disabled) return;
    setActive(i);
    setOpen(true);
  };
  const commit = (i: number) => {
    const next = options[i]?.value;
    if (next === undefined) return;
    if (value === undefined) setInner(next);
    if (next !== current) onChange?.({ target: { value: next } });
    setOpen(false);
  };

  useLayoutEffect(() => {
    const t = trigger.current;
    const p = panel.current;
    if (!open || !t || !p) return;
    let up = false;
    const place = () => {
      const r = t.getBoundingClientRect();
      const h = p.offsetHeight;
      const below = window.innerHeight - r.bottom;
      up = below < h + 12 && r.top > below;
      p.style.minWidth = `${r.width}px`;
      p.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - p.offsetWidth - 8))}px`;
      p.style.top = `${up ? r.top - h - 6 : r.bottom + 6}px`;
      p.style.transformOrigin = up ? 'bottom' : 'top';
      placedUp.current = up;
    };
    place();
    if (!reducedMotion()) {
      p.animate(
        [
          { opacity: 0, transform: tucked(up) },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 160, easing: EASE_OUT_EXPO },
      );
    }
    const away = (e: PointerEvent) => {
      if (!t.contains(e.target as Node) && !p.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', away, true);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', away, true);
    };
  }, [open, panel]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, id]);

  const onKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const n = options.length;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        show(e.key === 'ArrowUp' ? Math.max(0, selected - 1) : selected);
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      // close the listbox only, not the dialog around it
      e.nativeEvent.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab') setOpen(false);
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(n - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(n - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      commit(active);
    } else if (e.key.length === 1) {
      const ch = e.key.toLowerCase();
      const hit = options
        .map((_, k) => (active + 1 + k) % n)
        .find((k) => textOf(options[k]!.label).toLowerCase().startsWith(ch));
      if (hit !== undefined) setActive(hit);
    }
  };

  return (
    <>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        disabled={disabled}
        {...rest}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        className={cn(
          'inline-flex min-h-11 items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 text-left text-sm text-ink transition-[border-color,box-shadow] duration-150 outline-none hover:border-line-strong focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action/15 aria-expanded:border-action aria-expanded:ring-3 aria-expanded:ring-action/15 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line',
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate">{options[selected]?.label}</span>
        <Icon
          name="chevron"
          className={cn(
            'h-4 w-4 shrink-0 rotate-90 text-secondary transition-transform duration-200 ease-out-expo motion-reduce:transition-none',
            open && '-rotate-90',
          )}
        />
      </button>
      {present &&
        createPortal(
          <div
            ref={panel}
            className="fixed z-[100] max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-line bg-surface p-1 font-sans text-sm text-ink shadow-lg shadow-slate-950/10"
          >
            <div
              id={`${id}-list`}
              role="listbox"
              aria-label={rest['aria-label']}
              className="max-h-72 overflow-y-auto overscroll-contain"
            >
              {options.map((o, i) => (
                <div
                  key={o.value}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === selected}
                  data-active={i === active || undefined}
                  onPointerEnter={() => setActive(i)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => commit(i)}
                  className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-ink data-active:bg-subtle aria-selected:font-medium"
                >
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap">{o.label}</span>
                  <Icon
                    name="check"
                    className={cn('h-4 w-4 text-action', i !== selected && 'invisible')}
                  />
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
