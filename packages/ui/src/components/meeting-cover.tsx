// MeetingCover — the image of a meeting: flat geometric art drawn from the
// meeting's id, so the same meeting always gets the same cover and no two look
// alike. It is what Pinterest does with photographs (the colour lives in the
// pictures, the interface around them stays neutral), made without any photo:
// nothing to license, nothing to download, nothing that pretends to show what
// was said. Four compositions (arches, orbs, waveform bars, quarter tiles) in
// six palettes (a person can choose either, or shuffle); the palettes are artwork, not UI chrome, so they are the one
// place hues other than the accent appear. They come from Pinterest's own
// scale (plum #7a2286, apricot #db5b06/#ffb380, green) plus the brand violet.
// Static SVG, no animation of its own: a card scales it on hover. Fills the
// box it is in (`slice`), so any aspect ratio works. On the dark canvas the
// pastels would out-shine every control, so the art is eased down a step.

import { useMemo, type ReactNode } from 'react';
import { cn } from '../lib/cn';

type Palette = { bg: string; a: string; b: string; c: string };

/** The colours the art is drawn in (artwork, not chrome); a person can pick one by its index. */
export const COVER_PALETTES: readonly Palette[] = [
  { bg: '#e6dcf8', a: '#4c2a85', b: '#8d6fe0', c: '#f3b6a0' }, // violet
  { bg: '#f7dcee', a: '#7a2286', b: '#d271df', c: '#ffd0a6' }, // plum
  { bg: '#ffe3cf', a: '#db5b06', b: '#ffb380', c: '#4c2a85' }, // apricot
  { bg: '#dcebd8', a: '#2f6b4a', b: '#8cc19a', c: '#f3d36b' }, // sage
  { bg: '#201c33', a: '#8d6fe0', b: '#e9e3fb', c: '#f3b6a0' }, // night
  { bg: '#dae5f3', a: '#31507a', b: '#8fb1dc', c: '#f6c177' }, // dusk
];

const W = 200;
const H = 150;

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;
const between = (r: Rand, lo: number, hi: number) => lo + r() * (hi - lo);
const f = (n: number) => +n.toFixed(1);

function arches(r: Rand, p: Palette): ReactNode[] {
  const cx = between(r, 70, 130);
  const base = between(r, 50, 64);
  const fills = [p.a, p.b, p.c];
  const shapes: ReactNode[] = [
    <circle key="sun" cx={f(between(r, 28, 60))} cy={f(between(r, 26, 44))} r={13} fill={p.c} />,
  ];
  for (let i = 0; i < 3; i++) {
    const radius = base - i * 15;
    const x = cx + (r() - 0.5) * 12;
    const top = H - (radius + 36 + r() * 26 - i * 6);
    shapes.push(
      <path
        key={i}
        d={`M${f(x - radius)} ${H}V${f(top + radius)}A${f(radius)} ${f(radius)} 0 0 1 ${f(x + radius)} ${f(top + radius)}V${H}Z`}
        fill={fills[i]}
      />,
    );
  }
  return shapes;
}

function orbs(r: Rand, p: Palette): ReactNode[] {
  const x = between(r, 70, 130);
  const y = between(r, 55, 95);
  return [
    <circle key="corner" cx={r() < 0.5 ? 0 : W} cy={0} r={46} fill={p.b} />,
    <circle key="a" cx={f(x)} cy={f(y)} r={f(between(r, 50, 60))} fill={p.a} />,
    <circle
      key="b"
      cx={f(x + between(r, -50, 50))}
      cy={f(y + between(r, 12, 40))}
      r={32}
      fill={p.b}
    />,
    <circle
      key="c"
      cx={f(x + between(r, -60, 60))}
      cy={f(y - between(r, 20, 44))}
      r={19}
      fill={p.c}
    />,
  ];
}

function bars(r: Rand, p: Palette): ReactNode[] {
  const count = 11;
  const step = W / count;
  const pop = Math.floor(r() * count);
  return Array.from({ length: count }, (_, i) => {
    const h = between(r, 22, 112);
    return (
      <rect
        key={i}
        x={f(i * step + step / 2 - 5)}
        y={f((H - h) / 2)}
        width={10}
        height={f(h)}
        rx={5}
        fill={i === pop ? p.c : i % 2 ? p.b : p.a}
      />
    );
  });
}

function tiles(r: Rand, p: Palette): ReactNode[] {
  const size = 50;
  const fills = [p.a, p.b, p.c, p.a];
  const shapes: ReactNode[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const kind = Math.floor(r() * 4);
      const fill = fills[Math.floor(r() * fills.length)];
      const at = `translate(${col * size} ${row * size}) rotate(${Math.floor(r() * 4) * 90} 25 25)`;
      if (kind === 0) {
        shapes.push(
          <path key={`${row}${col}`} d="M0 0H50A50 50 0 0 1 0 50Z" fill={fill} transform={at} />,
        );
      } else if (kind === 1) {
        shapes.push(
          <path key={`${row}${col}`} d="M0 0H50V25A25 25 0 0 1 0 25Z" fill={fill} transform={at} />,
        );
      } else if (kind === 2) {
        shapes.push(
          <circle
            key={`${row}${col}`}
            cx={col * size + 25}
            cy={row * size + 25}
            r={15}
            fill={fill}
          />,
        );
      }
    }
  }
  return shapes;
}

const COMPOSE = [arches, orbs, bars, tiles];
/** How many compositions there are (arches, orbs, bars, tiles), for a picker. */
export const COVER_COMPOSITIONS = COMPOSE.length;

/**
 * What a person chose for a cover; whatever is left out is drawn automatically from the seed.
 * `variation` re-rolls the shapes (and whatever is not chosen).
 */
export type CoverStyle = { composition?: number; palette?: number; variation?: number };

export function MeetingCover({
  seed,
  cover,
  className = '',
}: {
  seed: string;
  cover?: CoverStyle;
  className?: string;
}) {
  const { composition, palette: chosenPalette, variation } = cover ?? {};
  const art = useMemo(() => {
    const h = hash(variation ? `${seed}:${variation}` : seed);
    const r = mulberry32(h);
    // the automatic cover reads the generator exactly as before, so a meeting nobody has
    // touched keeps the cover it always had
    const palette = COVER_PALETTES[(chosenPalette ?? h) % COVER_PALETTES.length]!;
    const rolled = Math.floor(r() * COMPOSE.length);
    const compose = COMPOSE[(composition ?? rolled) % COMPOSE.length]!;
    return { bg: palette.bg, shapes: compose(r, palette) };
  }, [seed, composition, chosenPalette, variation]);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={cn('block h-full w-full [.scheme-dark_&]:brightness-[0.82]', className)}
    >
      <rect width={W} height={H} fill={art.bg} />
      {art.shapes}
    </svg>
  );
}
