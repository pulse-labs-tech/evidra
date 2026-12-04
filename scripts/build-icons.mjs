// pnpm icons — draws every static logo file from the one source of truth,
// packages/ui/src/brand/mark.json (the same numbers the <Logo> component uses):
//
//   apps/web/public/favicon.svg          browser tab; switches tile colour with the OS scheme
//   apps/web/public/favicon.ico          16/32/48, for browsers without SVG favicons
//   apps/web/public/apple-touch-icon.png 180, full-bleed (iOS rounds it itself)
//   apps/desktop/build/icon.png          1024, electron-builder derives .ico / .icns from it
//   apps/extension/public/icon/*.png     toolbar and store sizes; WXT lists them in the manifest
//
// Tile colours: aubergine #4c2a85 where the surface is light or unknown (desktop
// icon, iOS), violet #7655cc where it may be dark (extension toolbar, dark tabs);
// both are the `action` token of their theme. Run it after changing the mark.

import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const mark = JSON.parse(readFileSync(new URL('packages/ui/src/brand/mark.json', root), 'utf8'));

const AUBERGINE = { tile: '#4c2a85', dot: '#c4b0f5' };
const VIOLET = { tile: '#7655cc', dot: '#e4d9fb' };
const SIZE = mark.viewBox;
const MID = SIZE / 2;

/** The "e" stroke and the full stop; `scale` shrinks it toward the centre for full-bleed tiles. */
function glyph({ stroke, dot }, scale = 1) {
  const g =
    `<path d="${mark.path}" fill="none" stroke="${stroke}" stroke-width="${mark.strokeWidth}" ` +
    `stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${mark.dot.cx}" cy="${mark.dot.cy}" r="${mark.dot.r}" fill="${dot}"/>`;
  return scale === 1
    ? g
    : `<g transform="translate(${MID} ${MID}) scale(${scale}) translate(-${MID} -${MID})">${g}</g>`;
}

const svg = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">${body}</svg>`;

function tile({ tile: fill, dot }, { radius = mark.radius, scale = 1 } = {}) {
  return svg(
    `<rect width="${SIZE}" height="${SIZE}" rx="${radius}" fill="${fill}"/>` +
      glyph({ stroke: '#ffffff', dot }, scale),
  );
}

/** The tab icon: aubergine on light tab strips, violet on dark ones. */
function adaptive() {
  const css =
    `.t{fill:${AUBERGINE.tile}}.d{fill:${AUBERGINE.dot}}` +
    `@media (prefers-color-scheme:dark){.t{fill:${VIOLET.tile}}.d{fill:${VIOLET.dot}}}`;
  return svg(
    `<style>${css}</style><rect class="t" width="${SIZE}" height="${SIZE}" rx="${mark.radius}"/>` +
      `<path d="${mark.path}" fill="none" stroke="#fff" stroke-width="${mark.strokeWidth}" ` +
      `stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle class="d" cx="${mark.dot.cx}" cy="${mark.dot.cy}" r="${mark.dot.r}"/>`,
  );
}

const png = (source, size) =>
  new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng();

/** An .ico that carries PNG images (supported since Windows Vista and by every browser). */
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16;
    head.writeUInt8(size >= 256 ? 0 : size, at);
    head.writeUInt8(size >= 256 ? 0 : size, at + 1);
    head.writeUInt16LE(1, at + 4); // colour planes
    head.writeUInt16LE(32, at + 6); // bits per pixel
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

function write(path, data) {
  const file = fileURLToPath(new URL(path, root));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
  console.log(`${path}  ${typeof data === 'string' ? data.length : data.length} bytes`);
}

const light = tile(AUBERGINE);
write('apps/web/public/favicon.svg', adaptive() + '\n');
write(
  'apps/web/public/favicon.ico',
  ico([16, 32, 48].map((size) => ({ size, data: png(light, size) }))),
);
write(
  'apps/web/public/apple-touch-icon.png',
  png(tile(AUBERGINE, { radius: 0, scale: 0.84 }), 180),
);
write('apps/desktop/build/icon.png', png(light, 1024));
const toolbar = tile(VIOLET);
for (const size of [16, 32, 48, 96, 128]) {
  write(`apps/extension/public/icon/${size}.png`, png(toolbar, size));
}
