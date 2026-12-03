// Serves the built renderer from app://evidra/ instead of file://, so the app
// gets a real origin (browser-style routes, a CSP header, no file:// quirks).
// Unknown paths fall back to index.html for client-side routing.
// Recordings play from evidra-media://recordings/<id>.wav, with byte ranges.

import { net, protocol } from 'electron';
import { extname, join, normalize, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MEDIA_SCHEME } from '../shared/api';
import type { RecordingStore } from './recordings';

export const APP_SCHEME = 'app';
export const APP_ORIGIN = `${APP_SCHEME}://evidra`;

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  `media-src 'self' ${MEDIA_SCHEME}:`,
  "object-src 'none'",
  // 'self': index.html sets <base href="/"> so assets resolve on deep routes
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** Must run before app 'ready'. */
export function registerAppScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
    // stream: the media element reads it in ranges while playing
    {
      scheme: MEDIA_SCHEME,
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
    },
  ]);
}

const RECORDING_PATH = /^\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.wav$/i;
/** Bytes read per pull while streaming a range. */
const STREAM_CHUNK = 1 << 20;

/** A recording as a WAV file, honouring `Range` so the player can seek. */
export function serveRecordings(recordings: RecordingStore) {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    const url = new URL(request.url);
    const id = url.hostname === 'recordings' ? RECORDING_PATH.exec(url.pathname)?.[1] : undefined;
    const samples = id ? await recordings.samplesOnDisk(id) : null;
    if (!id || samples === null) return new Response(null, { status: 404 });

    const total = recordings.wavBytes(samples);
    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
    let start = 0;
    let end = total - 1;
    if (range?.[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(Number(range[2]), total - 1);
    } else if (range?.[2]) {
      start = Math.max(0, total - Number(range[2]));
    }
    if (start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
    }

    let position = start;
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (position > end) return controller.close();
        const last = Math.min(end, position + STREAM_CHUNK - 1);
        controller.enqueue(await recordings.readWav(id, samples, position, last));
        position = last + 1;
      },
    });
    return new Response(body, {
      status: range ? 206 : 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Content-Length': String(end - start + 1),
        'Accept-Ranges': 'bytes',
        ...(range && { 'Content-Range': `bytes ${start}-${end}/${total}` }),
        'Cache-Control': 'no-store',
      },
    });
  });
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
