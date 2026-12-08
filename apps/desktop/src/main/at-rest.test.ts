import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AUDIO_CHUNK_BYTES,
  audioFileKey,
  createAudioSealer,
  deriveKeys,
  newDataKey,
  openDocument,
  openSealedAudio,
  readAllAudio,
  readAudioSalt,
  SealedDataError,
  sealDocument,
  withAudio,
} from './at-rest';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'evidra-at-rest-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const keys = deriveKeys(newDataKey());

/** Seals `plain` in uneven pushes, as a recording arrives, and writes the file. */
function sealFile(plain: Buffer, audioKey = keys.audio) {
  const sealer = createAudioSealer(audioKey);
  const parts: Buffer[] = [];
  for (let at = 0, step = 1; at < plain.length; at += step, step = (step * 7 + 13) % 150_000 || 1) {
    parts.push(sealer.push(plain.subarray(at, at + step)));
  }
  parts.push(sealer.end());
  const path = join(dir, `${parts.length}-${plain.length}.f32.enc`);
  writeFileSync(path, Buffer.concat(parts));
  return path;
}

describe('deriveKeys', () => {
  it('gives two different 32-byte subkeys, the same for the same data key', () => {
    const dataKey = newDataKey();
    const a = deriveKeys(dataKey);
    expect(a.document).toHaveLength(32);
    expect(a.audio).toHaveLength(32);
    expect(a.document.equals(a.audio)).toBe(false);
    expect(deriveKeys(dataKey).document.equals(a.document)).toBe(true);
  });

  it('refuses a key of the wrong length', () => {
    expect(() => deriveKeys(randomBytes(16))).toThrow('32 bytes');
  });
});

describe('documents', () => {
  const text = JSON.stringify({ title: 'Họp kế hoạch quý 3', notes: 'Chốt ngân sách' });

  it('round-trips, with a fresh IV each time', () => {
    const a = sealDocument(keys.document, 'evidra.workspace.v1', text);
    const b = sealDocument(keys.document, 'evidra.workspace.v1', text);
    expect(a.equals(b)).toBe(false);
    expect(a.includes(Buffer.from('Chốt ngân sách'))).toBe(false);
    expect(openDocument(keys.document, 'evidra.workspace.v1', a)).toBe(text);
  });

  it('refuses another name, another key, a changed byte, or something else', () => {
    const sealed = sealDocument(keys.document, 'evidra.workspace.v1', text);
    expect(() => openDocument(keys.document, 'evidra.other', sealed)).toThrow(SealedDataError);
    expect(() => openDocument(keys.audio, 'evidra.workspace.v1', sealed)).toThrow(SealedDataError);
    const changed = Buffer.from(sealed);
    changed.writeUInt8(changed.readUInt8(20) ^ 1, 20);
    expect(() => openDocument(keys.document, 'evidra.workspace.v1', changed)).toThrow(
      SealedDataError,
    );
    expect(() => openDocument(keys.document, 'evidra.workspace.v1', Buffer.from(text))).toThrow(
      SealedDataError,
    );
  });
});

describe('audio', () => {
  it.each([0, 1_000, AUDIO_CHUNK_BYTES, AUDIO_CHUNK_BYTES * 3 + 124, AUDIO_CHUNK_BYTES * 20])(
    'round-trips %i bytes and reads any range',
    async (size) => {
      const plain = randomBytes(size);
      const path = sealFile(plain);
      expect(await readAllAudio(openSealedAudio(path, { audioKey: keys.audio }))).toEqual(plain);
      await withAudio(openSealedAudio(path, { audioKey: keys.audio }), async (audio) => {
        expect(audio.bytes).toBe(size);
        for (const [position, length] of [
          [0, 10],
          [AUDIO_CHUNK_BYTES - 3, 9],
          [Math.floor(size / 2), AUDIO_CHUNK_BYTES * 2 + 5],
          [Math.max(0, size - 1), 100],
          [size + 10, 10],
        ] as const) {
          const expected = plain.subarray(position, Math.min(size, position + length));
          expect(await audio.read(position, length)).toEqual(expected);
        }
      });
    },
  );

  it('does not hold the audio in the clear', () => {
    const plain = Buffer.alloc(AUDIO_CHUNK_BYTES * 2, 7);
    const sealed = readFileSync(sealFile(plain));
    expect(sealed.includes(Buffer.alloc(64, 7))).toBe(false);
  });

  it('opens with the key of that one file', async () => {
    const plain = randomBytes(AUDIO_CHUNK_BYTES + 5);
    const path = sealFile(plain);
    const fileKey = audioFileKey(keys.audio, await readAudioSalt(path));
    expect(await readAllAudio(openSealedAudio(path, { fileKey }))).toEqual(plain);
  });

  it('refuses a file cut off, extended, sealed with another key, or not finished', async () => {
    const plain = randomBytes(AUDIO_CHUNK_BYTES * 3);
    const sealed = readFileSync(sealFile(plain));
    const variant = (name: string, bytes: Buffer) => {
      const path = join(dir, name);
      writeFileSync(path, bytes);
      return openSealedAudio(path, { audioKey: keys.audio });
    };
    const chunk = AUDIO_CHUNK_BYTES + 16;
    // the empty final chunk dropped, then a whole chunk dropped
    await expect(variant('cut', sealed.subarray(0, sealed.length - 16))).rejects.toThrow(
      SealedDataError,
    );
    await expect(variant('cut2', sealed.subarray(0, sealed.length - 16 - chunk))).rejects.toThrow(
      SealedDataError,
    );
    await expect(variant('long', Buffer.concat([sealed, randomBytes(40)]))).rejects.toThrow(
      SealedDataError,
    );
    const other = deriveKeys(newDataKey());
    await expect(
      openSealedAudio(sealFile(plain, other.audio), { audioKey: keys.audio }),
    ).rejects.toThrow(SealedDataError);
    // a recording still being written: header and full chunks, no final chunk yet
    const sealer = createAudioSealer(keys.audio);
    await expect(variant('open', sealer.push(plain))).rejects.toThrow(SealedDataError);
  });

  it('refuses a changed chunk when it is read', async () => {
    const plain = randomBytes(AUDIO_CHUNK_BYTES * 3);
    const path = sealFile(plain);
    const bytes = readFileSync(path);
    const inSecondChunk = 20 + AUDIO_CHUNK_BYTES + 16 + 100;
    bytes.writeUInt8(bytes.readUInt8(inSecondChunk) ^ 1, inSecondChunk);
    writeFileSync(path, bytes);
    await withAudio(openSealedAudio(path, { audioKey: keys.audio }), async (audio) => {
      expect(await audio.read(0, 10)).toEqual(plain.subarray(0, 10));
      await expect(audio.read(AUDIO_CHUNK_BYTES, 10)).rejects.toThrow(SealedDataError);
    });
  });
});
