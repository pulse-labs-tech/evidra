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
import { Icon } from './icon';
import { createCaustics } from '../lib/caustics';
import { EASE_OUT_EXPO, reducedMotion } from '../lib/motion';
import { cn } from '../lib/cn';

// Select — ns-ui `select-caustic`: a trigger button plus a listbox panel, each
// layered as surface → caustic light canvas → content. (ns-ui frosts the
// canvas with a backdrop-blur; that re-blurs every animation frame and lagged,
// so the surface sits underneath instead — visually near-identical.)
// The panel scales 0.96 → 1 over 180ms on ease-out-expo from the trigger edge;
// its caustics simmer only while open, and the closed trigger keeps one static
// frame. Drop-in for <select>: reads its <option> children and calls
// onChange({ target: { value } }). The panel is portaled so scroll containers,
// modals and the phone frame never clip it.
export type SelectChange = { target: { value: string } };

const textOf = (n: ReactNode): string =>
  Array.isArray(n) ? n.map(textOf).join('') : n == null || typeof n === 'boolean' ? '' : String(n);

let causticSeed = 1;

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
  const [dark, setDark] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const triggerCanvas = useRef<HTMLCanvasElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelCanvas = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const seed = useRef(0);
  if (!seed.current) seed.current = causticSeed++ * 7919;
  const id = useId();
  const show = (i = selected) => {
    if (disabled || !trigger.current) return;
    setDark(getComputedStyle(trigger.current).colorScheme.includes('dark'));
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
  // trigger: one static caustic frame — redrawn on resize, hover (cheap theme catch-up) and close
  const painted = useRef<{ engine: ReturnType<typeof createCaustics>; key: string } | null>(null);
  const paintTrigger = () => {
    const c = triggerCanvas.current,
      t = trigger.current;
    if (!c || !t) return;
    const r = c.getBoundingClientRect();
    const key = `${Math.round(r.width)}x${Math.round(r.height)}:${getComputedStyle(t).colorScheme}`;
    if (painted.current?.key === key) return;
    const engine = painted.current?.engine ?? createCaustics(c, 6, seed.current);
    painted.current = { engine, key };
    engine.readInk();
    if (engine.resize()) {
      engine.layout(r.height);
      engine.draw(0, null);
    }
  };
  useEffect(() => {
    const t = trigger.current;
    if (!t) return;
    const ro = new ResizeObserver(paintTrigger);
    ro.observe(t);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!open) paintTrigger();
  }, [open, dark]);
  useLayoutEffect(() => {
    const t = trigger.current,
      p = panel.current,
      c = panelCanvas.current;
    if (!open || !t || !p || !c) return;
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
    };
    place();
    const still = reducedMotion();
    if (!still)
      p.animate(
        [
          { opacity: 0, transform: `translateY(${up ? 4 : -4}px) scale(0.96)` },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 180, easing: EASE_OUT_EXPO },
      );
    // panel caustics: clustered at the trigger edge, spring out down the list, simmer while open
    const k = createCaustics(c, 8, seed.current + 1);
    k.readInk();
    k.resize();
    const rows = list.current?.querySelectorAll<HTMLElement>('[role=option]');
    const lens = () => {
      const l = list.current;
      const row = rows?.[activeRef.current];
      return l && row
        ? { x: c.clientWidth / 2, y: row.offsetTop - l.scrollTop + row.offsetHeight / 2 }
        : null;
    };
    let raf = 0,
      last = 0;
    if (still) {
      k.layout(c.clientHeight);
      k.draw(0, lens());
    } else {
      k.layout(c.clientHeight, { x: c.clientWidth / 2, y: up ? c.clientHeight : 0 });
      // the drift is slow (6–10px/s), so 30fps reads identically to 60 at half the cost
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame);
        if (last && now - last < 32) return;
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 30;
        last = now;
        k.step(dt);
        k.draw(now / 1000, lens());
      };
      raf = requestAnimationFrame(frame);
    }
    const away = (e: PointerEvent) => {
      if (!t.contains(e.target as Node) && !p.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', away, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', away, true);
    };
  }, [open]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);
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
        onPointerEnter={paintTrigger}
        className={cn(
          `relative isolate inline-flex cursor-pointer items-center justify-between gap-2 overflow-hidden text-left transition-[border-color,box-shadow,background-color] duration-150 hover:border-line-strong aria-expanded:border-action aria-expanded:ring-2 aria-expanded:ring-focus/20 disabled:cursor-not-allowed disabled:opacity-60`,
          className,
        )}
      >
        <canvas
          ref={triggerCanvas}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-surface/40"
        />
        <span className="min-w-0 flex-1 truncate">{options[selected]?.label}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-secondary transition-transform duration-200 ease-out-expo ${open ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open &&
        createPortal(
          <div
            ref={panel}
            className={`${dark ? 'scheme-dark' : 'scheme-light'} fixed z-[100] isolate max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-line bg-surface font-sans text-sm text-ink shadow-xl shadow-slate-950/15`}
          >
            <canvas
              ref={panelCanvas}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -z-10 h-full w-full"
            />
            <div
              ref={list}
              id={`${id}-list`}
              role="listbox"
              aria-label={rest['aria-label']}
              className="max-h-72 overflow-y-auto overscroll-contain p-1"
            >
              {options.map((o, i) => (
                <div
                  key={o.value}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === selected}
                  onPointerMove={() => setActive(i)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => commit(i)}
                  className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 transition-colors duration-100 ${i === active ? 'bg-ink/[0.04] text-ink' : 'text-secondary'} ${i === selected ? 'font-medium text-ink' : ''}`}
                >
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap">{o.label}</span>
                  <Icon
                    name="check"
                    className={`h-4 w-4 text-action transition-opacity ${i === selected ? 'opacity-100' : 'opacity-0'}`}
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
