// Why a model download failed, in terms a person can act on. Node's fetch hides the real
// reason behind "TypeError: fetch failed" (it is in `error.cause`), and Chromium's net.fetch
// reports `net::ERR_…` names; both are read here so the app can say "no connection" or "your
// system does not trust the certificate" instead.

import type { ModelSpec } from './models';

export class ModelIntegrityError extends Error {
  constructor(spec: ModelSpec, actual: string) {
    super(`${spec.file}: SHA-256 ${actual} does not match pinned ${spec.sha256}`);
    this.name = 'ModelIntegrityError';
  }
}

export class DownloadHttpError extends Error {
  constructor(
    readonly status: number,
    file: string,
  ) {
    super(`${file}: download failed with HTTP ${status}`);
    this.name = 'DownloadHttpError';
  }
}

/** No byte arrived for too long: the connection is open but dead. */
export class DownloadStalledError extends Error {
  constructor(file: string, ms: number) {
    super(`${file}: no data received for ${Math.round(ms / 1000)} s (stalled)`);
    this.name = 'DownloadStalledError';
  }
}

export type DownloadFailureKind =
  | 'offline' // no route, DNS, proxy, reset or stalled connection
  | 'certificate' // TLS: the system does not trust the server's certificate
  | 'server' // the server answered with an error status
  | 'disk' // the file could not be written
  | 'integrity' // the bytes do not match the pinned SHA-256
  | 'unknown';

export type DownloadFailure = {
  kind: DownloadFailureKind;
  /** the technical trail (error codes, messages), for a support line and the log; never translated */
  detail: string;
};

type ErrorLike = { name?: unknown; code?: unknown; message?: unknown; cause?: unknown };

/** The error and its `cause`s, outermost first. */
function chain(error: unknown): ErrorLike[] {
  const links: ErrorLike[] = [];
  let current: unknown = error;
  while (current && typeof current === 'object' && links.length < 6) {
    links.push(current as ErrorLike);
    current = (current as ErrorLike).cause;
  }
  return links;
}

const text = (link: ErrorLike) =>
  [
    typeof link.code === 'string' ? link.code : '',
    typeof link.message === 'string' ? link.message : '',
  ]
    .filter(Boolean)
    .join(' ');

const DISK = /\b(ENOSPC|EACCES|EPERM|EROFS|EDQUOT|EMFILE|ENFILE|EIO)\b/;
const CERTIFICATE =
  /CERT_|UNABLE_TO_(GET_ISSUER|VERIFY)|SELF_SIGNED|DEPTH_ZERO|ERR_TLS|ERR_SSL|certificate/i;
const OFFLINE =
  /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|ENETDOWN|EPIPE|UND_ERR_|ERR_NAME_|ERR_INTERNET_DISCONNECTED|ERR_NETWORK|ERR_CONNECTION|ERR_TIMED_OUT|ERR_PROXY|ERR_TUNNEL|ERR_EMPTY_RESPONSE|ERR_ADDRESS|ERR_FAILED|fetch failed|terminated|stalled|aborted|socket/i;

export function classifyDownloadError(error: unknown): DownloadFailure {
  const links = chain(error);
  const lines = links.map(text).filter((line, i, all) => line && all.indexOf(line) === i);
  const detail = lines.join(' ← ').slice(0, 400) || 'unknown error';
  const all = lines.join('\n');

  const kind: DownloadFailureKind = links.some((l) => l instanceof ModelIntegrityError)
    ? 'integrity'
    : links.some((l) => l instanceof DownloadHttpError)
      ? 'server'
      : DISK.test(all)
        ? 'disk'
        : CERTIFICATE.test(all)
          ? 'certificate'
          : OFFLINE.test(all)
            ? 'offline'
            : 'unknown';
  return { kind, detail };
}

/** Worth another attempt (resuming where the file stopped): the network, not the person's system. */
export function isTransientDownloadError(error: unknown): boolean {
  const http = chain(error).find((l): l is DownloadHttpError => l instanceof DownloadHttpError);
  // 416: the partial file did not match the server's; it is deleted and the next attempt starts over
  if (http) return http.status >= 500 || http.status === 429 || http.status === 416;
  return classifyDownloadError(error).kind === 'offline';
}
