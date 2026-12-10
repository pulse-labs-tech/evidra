// Utility process that owns the whisper.cpp addon. Model load (a few seconds) and
// decoding (about the length of the meeting on a 6-core CPU) happen here, off Electron's
// main thread. The model is loaded once and reused for every job; main ends
// this process after a quiet period, and exit frees the native memory.

import { createRequire } from 'node:module';
import {
  type NativeSegment,
  type NativeTranscriber,
  prepareAudio,
  transcribeWithRetry,
  WHISPER_DECODE,
  type WhisperAddon,
} from '@evidra/stt';
import { openPlainAudio, openSealedAudio, readAllAudio } from './at-rest';
import type { FromWorker, ToWorker } from './stt-protocol';

const port = process.parentPort;
const send = (message: FromWorker) => port.postMessage(message);

let transcriber: NativeTranscriber | null = null;
let loadedWith = '';
// An abort can arrive while the model loads or the file is read; the addon clears its own
// flag when decoding starts, so the request is kept here and checked before that.
let abortRequested = false;
const CANCELLED = 'Transcription was cancelled';

/**
 * The recording as a Float32Array (copied if the Buffer is not 4-byte aligned). An encrypted
 * one is decrypted here, in memory, with the key of that file alone.
 */
async function readPcm(path: string, fileKey: string | undefined) {
  const bytes = await readAllAudio(
    fileKey
      ? openSealedAudio(path, { fileKey: Buffer.from(fileKey, 'base64') })
      : openPlainAudio(path),
  );
  if (bytes.byteOffset % 4 === 0) {
    return new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.length / 4));
  }
  return new Float32Array(new Uint8Array(bytes).buffer, 0, Math.floor(bytes.length / 4));
}

async function transcribe(job: Extract<ToWorker, { type: 'transcribe' }>) {
  const key = `${job.modelPath}|${job.threads}`;
  if (!transcriber || loadedWith !== key) {
    transcriber?.free();
    const started = performance.now();
    const addon = createRequire(__filename)(job.addonPath) as WhisperAddon;
    transcriber = new addon.Transcriber({ model: job.modelPath, threads: job.threads });
    loadedWith = key;
    send({
      type: 'loaded',
      loadMs: performance.now() - started,
      whisperVersion: addon.whisperVersion,
    });
  } else {
    send({ type: 'loaded', loadMs: 0, whisperVersion: '' });
  }
  const samples = await readPcm(job.pcmPath, job.fileKey);
  if (abortRequested) throw new Error(CANCELLED);
  // shelf + loudness, in place: the decoder hears what the benchmark was tuned on
  prepareAudio(samples);
  if (abortRequested) throw new Error(CANCELLED);
  // one pass, then a second over the stretches whisper wrote an invented sentence over
  // (a few per cent of the recording): main gets the segments as they come, and what replaces them
  const { stats } = await transcribeWithRetry({
    engine: transcriber,
    samples,
    sampleRate: WHISPER_DECODE.sampleRate,
    options: job.options,
    attempts: job.attempts,
    listen: job.listen,
    signal: {
      get aborted() {
        return abortRequested;
      },
    },
    onSegment: (segment) => send({ type: 'segment', segment: segment as NativeSegment }),
    onProgress: (percent) => send({ type: 'progress', percent }),
    onListen: (percent) => send({ type: 'listening', percent }),
    onCheck: (percent) => send({ type: 'checking', percent }),
    onRedone: (redone) => send({ type: 'redone', redone }),
  });
  if (abortRequested) throw new Error(CANCELLED);
  send({ type: 'done', stats });
}

port.on('message', ({ data }: { data: ToWorker }) => {
  if (data.type === 'abort') {
    abortRequested = true;
    transcriber?.abort();
    return;
  }
  abortRequested = false;
  transcribe(data).catch((error: unknown) =>
    send({ type: 'error', message: error instanceof Error ? error.message : String(error) }),
  );
});

process.on('exit', () => transcriber?.free());
