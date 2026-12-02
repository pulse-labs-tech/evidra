// Serves the built renderer from app://evidra/ instead of file://, so the app
// gets a real origin (browser-style routes, a CSP header, no file:// quirks).
// Unknown paths fall back to index.html for client-side routing.

import { net, protocol } from 'electron';
import { extname, join, normalize, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const APP_SCHEME = 'app';
export const APP_ORIGIN = `${APP_SCHEME}://evidra`;

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  // 'self': index.html sets <base href="/"> so assets resolve on deep routes
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Must run before app 'ready'. */
export function registerAppScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

export function serveRenderer(rendererDir: string) {
  protocol.handle(APP_SCHEME, async (request) => {
    const { pathname } = new URL(request.url);
    const requested = normalize(join(rendererDir, decodeURIComponent(pathname)));
    // never serve anything outside the renderer folder
    const inside = !relative(rendererDir, requested).startsWith('..');
    const file = inside && extname(requested) ? requested : join(rendererDir, 'index.html');
    const response = await net.fetch(pathToFileURL(file).toString());
    const headers = new Headers(response.headers);
    headers.set('Content-Security-Policy', CSP);
    headers.set('X-Content-Type-Options', 'nosniff');
    return new Response(response.body, { status: response.status, headers });
  });
}
