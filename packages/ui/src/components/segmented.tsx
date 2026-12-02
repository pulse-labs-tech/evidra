import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { type Glyph, Icon } from './icon';
import { tooltipProps } from './tooltip';
import { reducedMotion } from '../lib/motion';

// Segmented — ns-ui `segmented-control-fling`. The selection pill is grabbable:
// drag the selected segment and release, and the pill coasts on the release
// velocity (mean of the last 80ms of pointer samples) under exponential
// friction v *= exp(-4.5·dt), rubber-bands off the track ends (overshoot drawn
// at 0.35, spring back k=320 ζ=0.9), and below 300px/s captures into the
// nearest segment on a spring (k=280 ζ=0.8) with one small overshoot. Click
// and keyboard glide x + size on a critically damped spring (k=220 ζ=1).
// Direct-DOM rAF loop, no React state per frame; a 1s forced-settle deadline;
// the value commits once, on detent. Reduced motion: no coast, no glide.
export type Segment = { value: string; label: string; icon?: Glyph };

type SegRect = { start: number; size: number; cross: number; crossSize: number };

export function Segmented({
  options,
  value,
  onChange,
  label,
  vertical = false,
  floating = false,
  labelClass = '',
  commitDelay = 0,
}: {
  options: Segment[];
  value: string;
  onChange: (v: string) => void;
  label: string;
  vertical?: boolean;
  floating?: boolean;
  labelClass?: string;
  commitDelay?: number;
}) {
  const [local, setLocal] = useState(value);
  const [preview, setPreview] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const sim = useRef({
    pos: 0,
    size: 0,
    v: 0,
    vs: 0,
    mode: 'idle' as 'idle' | 'glide' | 'drag' | 'coast' | 'capture',
    target: 0,
    raf: 0,
    last: 0,
    t0: 0,
    swallowClick: false,
    preview: '' as string | null,
  });
  const drag = useRef<{
    id: number;
    origin: number;
    from: number;
    active: boolean;
    samples: { t: number; p: number }[];
  } | null>(null);
  const layout = useRef({ seated: false, vertical });
  const live = useRef({ local, options, vertical });
  live.current = { local, options, vertical };
  useEffect(() => setLocal(value), [value]);

  const segs = (): SegRect[] =>
    Array.from(root.current?.querySelectorAll<HTMLElement>('[role=radio]') ?? []).map((b) =>
      live.current.vertical
        ? {
            start: b.offsetTop,
            size: b.offsetHeight,
            cross: b.offsetLeft,
            crossSize: b.offsetWidth,
          }
        : {
            start: b.offsetLeft,
            size: b.offsetWidth,
            cross: b.offsetTop,
            crossSize: b.offsetHeight,
          },
    );
  const nearest = (s: SegRect[], center: number) =>
    s.reduce(
      (best, r, i) =>
        Math.abs(r.start + r.size / 2 - center) <
        Math.abs(s[best]!.start + s[best]!.size / 2 - center)
          ? i
          : best,
      0,
    );
  // segments may differ in size: interpolate between the two the pill straddles
  const sizeAt = (s: SegRect[], center: number) => {
    const c = s.map((r) => r.start + r.size / 2);
    if (center <= c[0]!) return s[0]!.size;
    for (let i = 0; i < s.length - 1; i++)
      if (center <= c[i + 1]!)
        return (
          s[i]!.size + (s[i + 1]!.size - s[i]!.size) * ((center - c[i]!) / (c[i + 1]! - c[i]!))
        );
    return s[s.length - 1]!.size;
  };
  const write = () => {
    const p = pill.current;
    const s = segs();
    if (!p || !s.length) return;
    const st = sim.current;
    const lo = s[0]!.start;
    const hi = s[s.length - 1]!.start + s[s.length - 1]!.size - st.size;
    const shown =
      st.pos < lo ? lo + (st.pos - lo) * 0.35 : st.pos > hi ? hi + (st.pos - hi) * 0.35 : st.pos;
    const v = live.current.vertical;
    p.style.transform = v
      ? `translate(${s[0]!.cross}px, ${shown}px)`
      : `translate(${shown}px, ${s[0]!.cross}px)`;
    p.style.width = `${v ? s[0]!.crossSize : st.size}px`;
    p.style.height = `${v ? st.size : s[0]!.crossSize}px`;
  };
  const showPreview = (next: string | null) => {
    if (sim.current.preview !== next) {
      sim.current.preview = next;
      setPreview(next);
    }
  };
  const commit = (v: string) => {
    if (v === live.current.local) return;
    setLocal(v);
    if (commitDelay && !reducedMotion()) window.setTimeout(() => onChange(v), commitDelay);
    else onChange(v);
  };
  const snapTo = (i: number) => {
    const s = segs();
    const st = sim.current;
    if (!s[i]) return;
    cancelAnimationFrame(st.raf);
    Object.assign(st, {
      pos: s[i]!.start,
      size: s[i]!.size,
      v: 0,
      vs: 0,
      mode: 'idle',
      raf: 0,
      last: 0,
    });
    write();
  };
  const loop = (now: number) => {
    const st = sim.current;
    const s = segs();
    if (!s.length) {
      st.raf = 0;
      return;
    }
    const dt = st.last ? Math.min(0.05, (now - st.last) / 1000) : 1 / 60;
    st.last = now;
    const overdue = now - st.t0 > 1000;
    if (st.mode === 'coast') {
      st.v *= Math.exp(-4.5 * dt);
      const lo = s[0]!.start,
        hi = s[s.length - 1]!.start + s[s.length - 1]!.size - st.size;
      if (st.pos < lo || st.pos > hi) {
        const edge = st.pos < lo ? lo : hi;
        const k = 320,
          c = 2 * 0.9 * Math.sqrt(k);
        st.v += (-k * (st.pos - edge) - c * st.v) * dt;
      }
      st.pos += st.v * dt;
      st.size = sizeAt(s, st.pos + st.size / 2);
      const near = nearest(s, st.pos + st.size / 2);
      showPreview(live.current.options[near]?.value ?? null);
      if (Math.abs(st.v) < 300 || overdue) {
        st.mode = 'capture';
        st.target = near;
      }
    } else if (st.mode === 'capture' || st.mode === 'glide') {
      const t = s[st.target]!;
      const [k, z] = st.mode === 'capture' ? [280, 0.8] : [220, 1];
      const c = 2 * z * Math.sqrt(k);
      st.v += (-k * (st.pos - t.start) - c * st.v) * dt;
      st.pos += st.v * dt;
      st.vs += (-k * (st.size - t.size) - c * st.vs) * dt;
      st.size += st.vs * dt;
      if (
        overdue ||
        (Math.abs(st.pos - t.start) < 0.3 &&
          Math.abs(st.size - t.size) < 0.3 &&
          Math.abs(st.v) + Math.abs(st.vs) < 6)
      ) {
        const captured = st.mode === 'capture';
        snapTo(st.target);
        showPreview(null);
        if (captured) commit(live.current.options[st.target]!.value);
        return;
      }
    }
    write();
    st.raf = requestAnimationFrame(loop);
  };
  const run = (mode: 'glide' | 'coast' | 'capture') => {
    const st = sim.current;
    st.mode = mode;
    st.t0 = performance.now();
    if (!st.raf) {
      st.last = 0;
      st.raf = requestAnimationFrame(loop);
    }
  };

  // click / keyboard / external value → glide; first paint and orientation flips seat instantly
  useLayoutEffect(() => {
    const i = options.findIndex((o) => o.value === local);
    const s = segs();
    if (i < 0 || !s.length) return;
    const flipped = layout.current.vertical !== vertical;
    layout.current.vertical = vertical;
    const st = sim.current;
    if (!layout.current.seated || flipped || reducedMotion()) {
      layout.current.seated = true;
      snapTo(i);
      return;
    }
    if (st.mode === 'drag' || st.mode === 'coast' || st.mode === 'capture') return;
    if (st.mode === 'idle' && st.pos === s[i]!.start && st.size === s[i]!.size) return;
    st.target = i;
    run('glide');
  }, [local, vertical]);
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    const ro = new ResizeObserver(() => {
      if (sim.current.mode === 'idle')
        snapTo(live.current.options.findIndex((o) => o.value === live.current.local));
    });
    ro.observe(r);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(sim.current.raf);
      sim.current.raf = 0;
    };
  }, []);

  // grab the selected segment to drag the pill
  const axis = (e: { clientX: number; clientY: number }) => (vertical ? e.clientY : e.clientX);
  const onDown = (e: ReactPointerEvent<HTMLButtonElement>, v: string) => {
    if (v !== local || e.button !== 0) return;
    drag.current = {
      id: e.pointerId,
      origin: axis(e),
      from: sim.current.pos,
      active: false,
      samples: [],
    };
  };
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const st = sim.current;
    if (!d || d.id !== e.pointerId) return;
    const p = axis(e);
    if (!d.active) {
      if (Math.abs(p - d.origin) < 4) return;
      d.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      cancelAnimationFrame(st.raf);
      Object.assign(st, { mode: 'drag', raf: 0, v: 0, vs: 0 });
      pill.current?.setAttribute('data-drag', '');
    }
    const s = segs();
    st.pos = d.from + (p - d.origin);
    st.size = sizeAt(s, st.pos + st.size / 2);
    write();
    showPreview(options[nearest(s, st.pos + st.size / 2)]?.value ?? null);
    d.samples.push({ t: e.timeStamp, p });
    while (d.samples.length > 2 && e.timeStamp - d.samples[0]!.t > 80) d.samples.shift();
  };
  const onUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.active) return;
    pill.current?.removeAttribute('data-drag');
    sim.current.swallowClick = true;
    const a = d.samples[0],
      b = d.samples[d.samples.length - 1];
    const st = sim.current;
    const s = segs();
    st.v = a && b && b.t > a.t ? ((b.p - a.p) / (b.t - a.t)) * 1000 : 0;
    if (reducedMotion()) {
      const i = nearest(s, st.pos + st.size / 2);
      snapTo(i);
      showPreview(null);
      commit(options[i]!.value);
      return;
    }
    run('coast');
  };
  const hover = (on: boolean) =>
    on ? pill.current?.setAttribute('data-hover', '') : pill.current?.removeAttribute('data-hover');

  const shown = preview ?? local;
  // tooltip only while the segment is icon-only (its label hidden or sr-only)
  const labelHidden = (el: HTMLElement) => {
    const text = el.lastElementChild as HTMLElement | null;
    return !text || text.offsetWidth <= 1;
  };
  const segTip = (text: string) => tooltipProps(text, labelHidden);
  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      className={`relative flex gap-1 p-1 ${vertical ? 'flex-col' : 'items-center'} ${floating ? 'rounded-xl border border-line bg-surface/85 shadow-lg shadow-slate-950/10 backdrop-blur-xl backdrop-saturate-150' : 'rounded-lg border border-line bg-canvas'}`}
      onKeyDown={(e) => {
        const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const i = options.findIndex((o) => o.value === local);
        const n =
          options[(i + (keys.indexOf(e.key) < 2 ? 1 : -1) + options.length) % options.length]!;
        commit(n.value);
        root.current?.querySelector<HTMLElement>(`[data-value="${n.value}"]`)?.focus();
      }}
    >
      <span
        ref={pill}
        aria-hidden="true"
        className="group/pill pointer-events-none absolute left-0 top-0 rounded-md bg-surface shadow-sm shadow-slate-950/10 ring-1 ring-line transition-[scale,box-shadow] duration-200 ease-out-expo data-[hover]:scale-[1.03] data-[drag]:scale-[1.06] data-[drag]:shadow-md data-[drag]:shadow-slate-950/15 motion-reduce:transition-none"
      >
        {/* six-dot grip — the pill advertises that it can be grabbed */}
        <span
          className={`absolute grid gap-[2px] opacity-0 transition-opacity duration-200 group-data-[hover]/pill:opacity-50 group-data-[drag]/pill:opacity-70 ${vertical ? 'right-[3px] top-1/2 -translate-y-1/2 grid-cols-2' : 'bottom-[3px] left-1/2 -translate-x-1/2 grid-cols-3'}`}
        >
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="h-[2px] w-[2px] rounded-full bg-secondary" />
          ))}
        </span>
      </span>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={local === o.value}
          aria-label={o.label}
          tabIndex={local === o.value ? 0 : -1}
          data-value={o.value}
          onClick={() => {
            if (sim.current.swallowClick) {
              sim.current.swallowClick = false;
              return;
            }
            commit(o.value);
          }}
          onPointerDown={(e) => onDown(e, o.value)}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onPointerEnter={(e) => {
            if (local === o.value) hover(true);
            segTip(o.label).onPointerEnter(e);
          }}
          onPointerLeave={(e) => {
            hover(false);
            segTip(o.label).onPointerLeave(e);
          }}
          onFocus={(e) => segTip(o.label).onFocus(e)}
          onBlur={(e) => segTip(o.label).onBlur(e)}
          className={`relative z-10 inline-flex min-h-10 min-w-10 select-none items-center justify-center gap-2 rounded-md px-2.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${local === o.value ? `cursor-grab active:cursor-grabbing ${vertical ? 'touch-pan-x' : 'touch-pan-y'}` : ''} ${shown === o.value ? 'text-action' : 'text-secondary hover:text-ink'}`}
        >
          {o.icon && <Icon name={o.icon} className="h-[18px] w-[18px]" />}
          <span className={labelClass}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
