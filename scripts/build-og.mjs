// pnpm og — draws the link-preview image, apps/web/public/og-image.png (1200×630),
// the picture Slack, Zalo, Facebook, LinkedIn, X and iMessage show when the web app's
// link is shared. Same sources as the app: the mark is brand/mark.json, the font is
// Geist (the one `@evidra/ui` ships), the colours are the light tokens of styles.css.
// No sample content: the right-hand card is transcript rows as bars, one of them cited,
// never words that pretend to have been said (AGENTS.md, covers).
//
// It renders an HTML page with headless Edge or Chrome (whichever is installed, or
// set CHROME_PATH), because that is the only renderer here that loads Geist's woff2.
// Run it after changing the mark or the copy below, and commit the PNG.

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const mark = JSON.parse(readFileSync(new URL('packages/ui/src/brand/mark.json', root), 'utf8'));

const HEADLINE = 'Every answer, with the evidence behind it.';
const SUB = 'Record a meeting on your computer. Every passage keeps the moment it was said.';

const C = {
  canvas: '#f6f6f3',
  surface: '#ffffff',
  subtle: '#eeeee9',
  line: '#e5e5e0',
  ink: '#1c1b19',
  secondary: '#62625b',
  action: '#4c2a85',
  accent: '#4c2a85',
  accentSubtle: '#f1ebfb',
  dot: '#c4b0f5',
};

const require = createRequire(new URL('packages/ui/package.json', root));
const fontDir = join(
  fileURLToPath(new URL('.', pathToFileURL(require.resolve('@fontsource-variable/geist')))),
  'files',
);
const font = (name) => pathToFileURL(join(fontDir, name)).href;

const browser = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!browser) throw new Error('Install Edge or Chrome, or set CHROME_PATH.');

const rows = [
  { t: '00:12', w: 78 },
  { t: '00:41', w: 64 },
  { t: '01:08', w: 86, cited: true },
  { t: '01:33', w: 58 },
];

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Geist;src:url('${font('geist-latin-wght-normal.woff2')}');font-weight:100 900}
@font-face{font-family:Geist;src:url('${font('geist-latin-ext-wght-normal.woff2')}');font-weight:100 900;unicode-range:U+0100-02BA,U+1E00-1EFF}
@font-face{font-family:GeistMono;src:url('${
  pathToFileURL(
    join(
      fileURLToPath(
        new URL('.', pathToFileURL(require.resolve('@fontsource-variable/geist-mono'))),
      ),
      'files',
      'geist-mono-latin-wght-normal.woff2',
    ),
  ).href
}');font-weight:100 900}
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{background:${C.canvas};font-family:Geist,sans-serif;color:${C.ink};position:relative}
.brand{position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:16px}
.brand svg{width:60px;height:60px}
.brand b{font-size:40px;font-weight:600;letter-spacing:-0.04em}
.brand b i{font-style:normal;color:${C.accent}}
h1{position:absolute;left:72px;top:200px;width:560px;font-size:68px;line-height:1.04;font-weight:600;letter-spacing:-0.045em}
p{position:absolute;left:72px;top:446px;width:520px;font-size:27px;line-height:1.42;color:${C.secondary};letter-spacing:-0.01em}
.card{position:absolute;left:680px;top:78px;width:448px;height:474px;background:${C.surface};border:2px solid ${C.line};border-radius:28px;padding:34px 34px 30px;box-shadow:0 1px 2px rgba(28,27,25,.04)}
.row{display:flex;align-items:center;gap:20px;height:76px;padding:0 18px;margin:0 -18px;border-radius:14px}
.row.cited{background:${C.accentSubtle}}
.row span{font:500 21px GeistMono,monospace;color:${C.secondary};width:64px;flex:none}
.row.cited span{color:${C.accent}}
.row em{display:block;height:14px;border-radius:7px;background:${C.subtle}}
.row.cited em{background:${C.dot}}
.chip{position:absolute;right:34px;bottom:30px;display:flex;align-items:center;gap:10px;height:48px;padding:0 20px;border-radius:24px;background:${C.action};color:#fff;font-size:21px;font-weight:550}
.chip i{width:9px;height:9px;border-radius:50%;background:${C.dot}}
.top{font-size:19px;font-weight:550;letter-spacing:.02em;color:${C.secondary};margin-bottom:12px}
</style></head><body>
<div class="brand">
<svg viewBox="0 0 ${mark.viewBox} ${mark.viewBox}"><rect width="${mark.viewBox}" height="${mark.viewBox}" rx="${mark.radius}" fill="${C.action}"/><path d="${mark.path}" fill="none" stroke="#fff" stroke-width="${mark.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${mark.dot.cx}" cy="${mark.dot.cy}" r="${mark.dot.r}" fill="${C.dot}"/></svg>
<b>evidra<i>.</i></b></div>
<h1>${HEADLINE}</h1>
<p>${SUB}</p>
<div class="card"><div class="top">TRANSCRIPT</div>
${rows
  .map(
    (r) =>
      `<div class="row${r.cited ? ' cited' : ''}"><span>${r.t}</span><em style="width:${r.w}%"></em></div>`,
  )
  .join('')}
<div class="chip"><i></i>Cited at 01:08</div></div>
</body></html>`;

const dir = mkdtempSync(join(tmpdir(), 'evidra-og-'));
const page = join(dir, 'og.html');
const out = fileURLToPath(new URL('apps/web/public/og-image.png', root));
mkdirSync(join(out, '..'), { recursive: true });
writeFileSync(page, html);
rmSync(out, { force: true });
const run = spawnSync(
  browser,
  [
    '--headless=new',
    // a profile of its own: without it, a browser that is already open swallows the command
    `--user-data-dir=${join(dir, 'profile')}`,
    '--no-first-run',
    '--disable-gpu',
    '--hide-scrollbars',
    '--allow-file-access-from-files',
    '--force-device-scale-factor=1',
    '--window-size=1200,630',
    `--screenshot=${out}`,
    pathToFileURL(page).href,
  ],
  { stdio: 'inherit' },
);
if (run.status !== 0) throw new Error(`${browser} exited with ${run.status}`);
// the browser can return before it has written the screenshot: wait for the file
for (let i = 0; i < 100 && !(existsSync(out) && statSync(out).size > 0); i++) {
  await new Promise((r) => setTimeout(r, 200));
}
await new Promise((r) => setTimeout(r, 500));
rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
if (!existsSync(out)) throw new Error('The browser did not write the screenshot.');
console.log('apps/web/public/og-image.png');
