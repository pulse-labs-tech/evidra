import { describe, expect, it } from 'vitest';
import {
  classifyDownloadError,
  DownloadHttpError,
  DownloadStalledError,
  ModelIntegrityError,
} from './download-error';

const fetchFailed = (cause: object) => new TypeError('fetch failed', { cause });

describe('classifyDownloadError', () => {
  it.each([
    [
      'dns',
      fetchFailed(
        Object.assign(new Error('getaddrinfo ENOTFOUND huggingface.co'), { code: 'ENOTFOUND' }),
      ),
      'offline',
    ],
    ['reset', fetchFailed({ code: 'ECONNRESET' }), 'offline'],
    ['undici timeout', fetchFailed({ code: 'UND_ERR_CONNECT_TIMEOUT' }), 'offline'],
    ['chromium offline', new Error('net::ERR_INTERNET_DISCONNECTED'), 'offline'],
    ['chromium proxy', new Error('net::ERR_PROXY_CONNECTION_FAILED'), 'offline'],
    ['plain fetch failed', new TypeError('fetch failed'), 'offline'],
    ['stalled', new DownloadStalledError('m.bin', 30_000), 'offline'],
    ['node tls', fetchFailed({ code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' }), 'certificate'],
    ['self signed', fetchFailed({ code: 'SELF_SIGNED_CERT_IN_CHAIN' }), 'certificate'],
    ['chromium tls', new Error('net::ERR_CERT_AUTHORITY_INVALID'), 'certificate'],
    ['http', new DownloadHttpError(404, 'm.bin'), 'server'],
    ['disk full', Object.assign(new Error('no space left on device'), { code: 'ENOSPC' }), 'disk'],
    ['denied', Object.assign(new Error('permission denied'), { code: 'EACCES' }), 'disk'],
    ['hash', new ModelIntegrityError({ file: 'm.bin', sha256: 'a' } as never, 'b'), 'integrity'],
    ['other', new Error('something odd'), 'unknown'],
    ['not an error', 'nope', 'unknown'],
  ])('%s → %s', (_name, error, kind) => {
    expect(classifyDownloadError(error).kind).toBe(kind);
  });

  it('keeps the cause codes in the detail', () => {
    const { detail } = classifyDownloadError(
      fetchFailed(
        Object.assign(new Error('getaddrinfo ENOTFOUND huggingface.co'), { code: 'ENOTFOUND' }),
      ),
    );
    expect(detail).toContain('fetch failed');
    expect(detail).toContain('ENOTFOUND');
    expect(detail).toContain('huggingface.co');
  });
});
