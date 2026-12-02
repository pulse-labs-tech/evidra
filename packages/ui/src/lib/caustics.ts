// Caustics — ns-ui `select-caustic` light layer. Radial-gradient blobs summed
// with 'lighter' at 0.06–0.10 alpha, coloured between the accent and ink
// tokens, on a DPR-2-clamped canvas sized explicitly, full clear + redraw
// every frame. Blobs simmer (6–10px/s peak, 10–16px amplitude), spring from a
// clustered origin to anchors spread down the list (k=60 ζ=0.9), and an
// active-row lens (r=56) pulls nearby blobs up to 6px toward it over an
// accent pool.
export type Rgb = [number, number, number];

export const toRgb = (s: string): Rgb => {
  const m = s.match(/[\d.]+/g);
  return m && m.length >= 3 ? [Number(m[0]), Number(m[1]), Number(m[2])] : [0, 0, 0];
};

export function createCaustics(canvas: HTMLCanvasElement, count: number, seed: number) {
  const ctx = canvas.getContext('2d');
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let w = 0,
    h = 0,
    dpr = 1;
  let accent: Rgb = [79, 70, 229];
  let ink: Rgb = [15, 23, 42];
  const blobs = Array.from({ length: count }, () => {
    const amp = 10 + rnd() * 6;
    const speed = 6 + rnd() * 4;
    return {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      tx: 0,
      ty: 0,
      r: 0,
      amp,
      freq: speed / amp,
      ph: rnd() * 6.283,
      ph2: rnd() * 6.283,
      mix: rnd(),
      a: 0.06 + rnd() * 0.04,
    };
  });
  return {
    readInk() {
      const before = canvas.style.color;
      canvas.style.color = 'var(--color-action)';
      accent = toRgb(getComputedStyle(canvas).color);
      canvas.style.color = 'var(--color-ink)';
      ink = toRgb(getComputedStyle(canvas).color);
      canvas.style.color = before;
    },
    resize() {
      // soft gradients carry no detail, so a half-resolution backing store is
      // visually identical and 4–16× cheaper to fill than a DPR-2 one
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      dpr = 0.5;
      const bw = Math.max(1, Math.round(w * dpr)),
        bh = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      return w > 1 && h > 1;
    },
    // anchors spread evenly down `spread`; `from` clusters them for the open spring
    layout(spread: number, from?: { x: number; y: number }) {
      blobs.forEach((b, i) => {
        b.tx = w * (i % 2 ? 0.72 : 0.28) + (rnd() - 0.5) * w * 0.2;
        b.ty = ((i + 0.5) / count) * spread;
        b.r = Math.max(w, 120) * (0.34 + rnd() * 0.2);
        b.x = from ? from.x : b.tx;
        b.y = from ? from.y : b.ty;
        b.vx = 0;
        b.vy = 0;
      });
    },
    step(dt: number) {
      const k = 60,
        c = 2 * 0.9 * Math.sqrt(k);
      for (const b of blobs) {
        b.vx += (-k * (b.x - b.tx) - c * b.vx) * dt;
        b.vy += (-k * (b.y - b.ty) - c * b.vy) * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
    },
    draw(t: number, lens: { x: number; y: number } | null) {
      if (!ctx || w < 1) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      const paint = (x: number, y: number, r: number, c: Rgb, a: number) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`);
        g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      };
      for (const b of blobs) {
        let x = b.x + b.amp * Math.sin(b.ph + t * b.freq);
        let y = b.y + b.amp * Math.cos(b.ph2 + t * b.freq * 0.8);
        if (lens) {
          const dx = lens.x - x,
            dy = lens.y - y,
            d = Math.hypot(dx, dy);
          if (d > 0 && d < 56) {
            const pull = 6 * (1 - d / 56);
            x += (dx / d) * pull;
            y += (dy / d) * pull;
          }
        }
        const c: Rgb = [
          accent[0] + (ink[0] - accent[0]) * b.mix * 0.6,
          accent[1] + (ink[1] - accent[1]) * b.mix * 0.6,
          accent[2] + (ink[2] - accent[2]) * b.mix * 0.6,
        ].map(Math.round) as Rgb;
        paint(x, y, b.r, c, b.a);
      }
      if (lens) paint(lens.x, lens.y, 44, accent, 0.14); // tight accent pool under the active row
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}
