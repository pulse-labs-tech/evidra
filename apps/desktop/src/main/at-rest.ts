// Encryption at rest: AES-256-GCM over what Evidra keeps on disk. Node only (no
// Electron), so main, the transcription process and the tests share it.
//
// One 32-byte data key (wrapped by the OS, see storage-key.ts) gives two subkeys
// through HKDF-SHA256: one for workspace documents, one for audio.
//
// Document: `EVD1 | iv (12) | ciphertext | tag (16)`, sealed in one piece. The
// storage key's name is authenticated with it, so files cannot be swapped.
//
// Audio: `EVA1 | salt (16)`, then the plaintext in 64 KiB chunks, each
// `ciphertext | tag (16)`. Each file has its own key, HKDF(audio key, salt); a
// chunk's nonce is its index, and its index and whether it is the last chunk are
// authenticated. A finished file always ends with a final chunk (empty when the
// audio fills the last one exactly), so a cut-off or extended file is refused.
// Chunk i starts at a fixed offset, so any byte range is read without the rest.

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { open as openFile, type FileHandle } from 'node:fs/promises';

export const DATA_KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const SALT_BYTES = 16;
const DOCUMENT_MAGIC = Buffer.from('EVD1', 'ascii');
const AUDIO_MAGIC = Buffer.from('EVA1', 'ascii');
const AUDIO_HEADER_BYTES = AUDIO_MAGIC.length + SALT_BYTES;
/** Plaintext per audio chunk: 16,384 float32 samples, about a second at 16 kHz. */
export const AUDIO_CHUNK_BYTES = 64 * 1024;
const SEALED_CHUNK_BYTES = AUDIO_CHUNK_BYTES + TAG_BYTES;

const hkdf = (key: Buffer, salt: Buffer, info: string) =>
  Buffer.from(hkdfSync('sha256', key, salt, info, DATA_KEY_BYTES));

export type AtRestKeys = { document: Buffer; audio: Buffer };

/** The document and audio subkeys of a data key. */
export function deriveKeys(dataKey: Buffer): AtRestKeys {
  if (dataKey.length !== DATA_KEY_BYTES) throw new Error('A data key is 32 bytes');
  const none = Buffer.alloc(0);
  return {
    document: hkdf(dataKey, none, 'evidra/document/v1'),
    audio: hkdf(dataKey, none, 'evidra/audio/v1'),
  };
}

export const newDataKey = () => randomBytes(DATA_KEY_BYTES);

/** Thrown when sealed data is not ours, was changed, or was cut off. */
export class SealedDataError extends Error {
  constructor(what: string) {
    super(`${what} could not be decrypted: it is damaged or was encrypted with another key`);
    this.name = 'SealedDataError';
  }
}

// ---------------------------------------------------------------- documents

const documentAad = (name: string) => Buffer.concat([DOCUMENT_MAGIC, Buffer.from(name, 'utf8')]);

export function sealDocument(key: Buffer, name: string, text: string) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(documentAad(name));
  const body = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return Buffer.concat([DOCUMENT_MAGIC, iv, body, cipher.getAuthTag()]);
}

export function openDocument(key: Buffer, name: string, sealed: Buffer) {
  const head = DOCUMENT_MAGIC.length + IV_BYTES;
  if (sealed.length < head + TAG_BYTES || !sealed.subarray(0, 4).equals(DOCUMENT_MAGIC)) {
    throw new SealedDataError(name);
  }
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, sealed.subarray(4, head));
    decipher.setAAD(documentAad(name));
    decipher.setAuthTag(sealed.subarray(sealed.length - TAG_BYTES));
    const body = sealed.subarray(head, sealed.length - TAG_BYTES);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
  } catch {
    throw new SealedDataError(name);
  }
}

// -------------------------------------------------------------------- audio

const chunkNonce = (index: number) => {
  const nonce = Buffer.alloc(IV_BYTES);
  nonce.writeUIntBE(index, IV_BYTES - 6, 6);
  return nonce;
};
const chunkAad = (index: number, final: boolean) => {
  const aad = Buffer.alloc(7);
  aad.writeUIntBE(index, 0, 6);
  aad[6] = final ? 1 : 0;
  return aad;
};

/** The key one audio file is sealed with: what the transcription process is given. */
export const audioFileKey = (audioKey: Buffer, salt: Buffer) =>
  hkdf(audioKey, salt, 'evidra/audio-file/v1');

function sealChunk(fileKey: Buffer, index: number, final: boolean, plain: Buffer) {
  const cipher = createCipheriv('aes-256-gcm', fileKey, chunkNonce(index));
  cipher.setAAD(chunkAad(index, final));
  return Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
}

function openChunk(fileKey: Buffer, index: number, final: boolean, sealed: Buffer) {
  try {
    const decipher = createDecipheriv('aes-256-gcm', fileKey, chunkNonce(index));
    decipher.setAAD(chunkAad(index, final));
    decipher.setAuthTag(sealed.subarray(sealed.length - TAG_BYTES));
    return Buffer.concat([decipher.update(sealed.subarray(0, -TAG_BYTES)), decipher.final()]);
  } catch {
    throw new SealedDataError('The recording');
  }
}

/**
 * Seals audio as it arrives: `push` returns the bytes to append to the file (the header
 * first, then every chunk that filled up), `end` the final chunk.
 */
export function createAudioSealer(audioKey: Buffer) {
  const salt = randomBytes(SALT_BYTES);
  const fileKey = audioFileKey(audioKey, salt);
  let header: Buffer | null = Buffer.concat([AUDIO_MAGIC, salt]);
  let index = 0;
  let pending = Buffer.alloc(0);
  const take = () => {
    const out = header ? [header] : [];
    header = null;
    return out;
  };
  return {
    push(plain: Buffer): Buffer {
      const out = take();
      pending = pending.length ? Buffer.concat([pending, plain]) : Buffer.from(plain);
      let offset = 0;
      for (; pending.length - offset >= AUDIO_CHUNK_BYTES; offset += AUDIO_CHUNK_BYTES) {
        const chunk = pending.subarray(offset, offset + AUDIO_CHUNK_BYTES);
        out.push(sealChunk(fileKey, index++, false, chunk));
      }
      pending = Buffer.from(pending.subarray(offset));
      return Buffer.concat(out);
    },
    end(): Buffer {
      const out = take();
      out.push(sealChunk(fileKey, index++, true, pending));
      pending = Buffer.alloc(0);
      return Buffer.concat(out);
    },
  };
}

/** Plaintext bytes of an audio file, read at any position. */
export type AudioSource = {
  bytes: number;
  read(position: number, length: number): Promise<Buffer>;
  close(): Promise<void>;
};

/** Reads exactly `length` bytes at `position` (fewer only at the end of the file). */
async function readAt(file: FileHandle, position: number, length: number) {
  const out = Buffer.alloc(length);
  let done = 0;
  while (done < length) {
    const { bytesRead } = await file.read(out, done, length - done, position + done);
    if (!bytesRead) break;
    done += bytesRead;
  }
  return done === length ? out : out.subarray(0, done);
}

export async function openPlainAudio(path: string): Promise<AudioSource> {
  const file = await openFile(path, 'r');
  const { size } = await file.stat();
  return {
    bytes: size,
    read: (position, length) =>
      readAt(file, position, Math.max(0, Math.min(length, size - position))),
    close: () => file.close(),
  };
}

/** The salt in a sealed audio file's header; throws when the file is not sealed audio. */
export async function readAudioSalt(path: string) {
  const file = await openFile(path, 'r');
  try {
    const header = await readAt(file, 0, AUDIO_HEADER_BYTES);
    if (header.length < AUDIO_HEADER_BYTES || !header.subarray(0, 4).equals(AUDIO_MAGIC)) {
      throw new SealedDataError('The recording');
    }
    return header.subarray(AUDIO_MAGIC.length);
  } finally {
    await file.close();
  }
}

/**
 * Opens a finished sealed audio file. The last chunk is decrypted here, so a file that was
 * cut off, extended or not finished is refused before anything is played.
 */
export async function openSealedAudio(
  path: string,
  key: { audioKey: Buffer } | { fileKey: Buffer },
): Promise<AudioSource> {
  const salt = await readAudioSalt(path);
  const fileKey = 'fileKey' in key ? key.fileKey : audioFileKey(key.audioKey, salt);
  const file = await openFile(path, 'r');
  try {
    const size = (await file.stat()).size - AUDIO_HEADER_BYTES;
    const chunks = Math.ceil(size / SEALED_CHUNK_BYTES);
    const lastSealed = size - (chunks - 1) * SEALED_CHUNK_BYTES;
    if (chunks < 1 || lastSealed < TAG_BYTES) throw new SealedDataError('The recording');
    const offset = (index: number) => AUDIO_HEADER_BYTES + index * SEALED_CHUNK_BYTES;
    const last = openChunk(
      fileKey,
      chunks - 1,
      true,
      await readAt(file, offset(chunks - 1), lastSealed),
    );
    const bytes = (chunks - 1) * AUDIO_CHUNK_BYTES + last.length;

    const chunk = async (index: number) =>
      index === chunks - 1
        ? last
        : openChunk(fileKey, index, false, await readAt(file, offset(index), SEALED_CHUNK_BYTES));

    return {
      bytes,
      async read(position, length) {
        const end = Math.min(bytes, position + length);
        if (end <= position) return Buffer.alloc(0);
        // decrypted straight into the result: a whole recording is read once, not twice
        const out = Buffer.alloc(end - position);
        for (let i = Math.floor(position / AUDIO_CHUNK_BYTES); i * AUDIO_CHUNK_BYTES < end; i++) {
          const start = i * AUDIO_CHUNK_BYTES;
          const plain = await chunk(i);
          const from = Math.max(position, start) - start;
          const to = Math.min(end, start + plain.length) - start;
          plain.copy(out, start + from - position, from, to);
        }
        return out;
      },
      close: () => file.close(),
    };
  } catch (error) {
    await file.close();
    throw error;
  }
}

/** Calls `use` with the source and closes it afterwards. */
export async function withAudio<T>(
  source: Promise<AudioSource>,
  task: (a: AudioSource) => Promise<T>,
) {
  const audio = await source;
  try {
    return await task(audio);
  } finally {
    await audio.close();
  }
}

/** The whole plaintext of an audio source (the transcription process reads it whole). */
export const readAllAudio = (source: Promise<AudioSource>) =>
  withAudio(source, (audio) => audio.read(0, audio.bytes));
