// Runs transcription jobs in a utility process (stt-worker.ts), one at a time.
// The process keeps PhoWhisper loaded between jobs and is ended after
// IDLE_MS without work, which also frees the ~850 MB the model holds.

import { utilityProcess, type UtilityProcess } from 'electron';
import { availableParallelism } from 'node:os';
import { decodeThreads, transcribeOptions } from '@evidra/stt';
import type { TranscribeProgress, TranscriptResult } from '../shared/api';
import type { FromWorker, ToWorker } from './stt-protocol';

const IDLE_MS = 10 * 60_000;
/** Windows STATUS_ILLEGAL_INSTRUCTION: the addon is built for AVX2 CPUs. */
const ILLEGAL_INSTRUCTION = 0xc000001d;

const stoppedError = (code: number) =>
  new Error(
    code >>> 0 === ILLEGAL_INSTRUCTION
      ? 'This processor does not support AVX2, which on-device transcription needs (Intel Core 4th generation, AMD Ryzen or newer).'
      : `The transcription process stopped (exit code ${code})`,
  );

type Job = {
  pcmPath: string;
  fileKey?: Buffer;
  modelPath: string;
  vadModelPath: string;
  onProgress: (progress: TranscribeProgress) => void;
};

export function createTranscriptionService({
  workerPath,
  addonPath,
}: {
  workerPath: string;
  addonPath: string;
}) {
  let child: UtilityProcess | null = null;
  let idle: NodeJS.Timeout | undefined;
  let whisperVersion = '';
  let queue: Promise<unknown> = Promise.resolve();
  const threads = decodeThreads(availableParallelism());

  const spawn = () => {
    const process = utilityProcess.fork(workerPath, [], {
      serviceName: 'Evidra transcription',
      stdio: 'pipe',
    });
    process.stderr?.on('data', (chunk: Buffer) => console.warn(`[stt] ${chunk.toString().trim()}`));
    process.once('exit', () => {
      if (child === process) child = null;
    });
    return process;
  };

  const run = (job: Job, durationSeconds: number) =>
    new Promise<TranscriptResult>((resolve, reject) => {
      clearTimeout(idle);
      const worker = (child ??= spawn());
      const spans: TranscriptResult['spans'] = [];
      let loadMs = 0;
      job.onProgress({ phase: 'loading', position: 0, duration: durationSeconds });

      const settle = () => {
        worker.off('message', onMessage);
        worker.off('exit', onExit);
        idle = setTimeout(() => {
          if (child === worker) {
            child = null;
            worker.kill();
          }
        }, IDLE_MS);
      };
      const onExit = (code: number) => {
        settle();
        reject(stoppedError(code));
      };
      const onMessage = (message: FromWorker) => {
        switch (message.type) {
          case 'loaded':
            loadMs = message.loadMs;
            if (message.whisperVersion) whisperVersion = message.whisperVersion;
            break;
          case 'segment':
            spans.push({
              start: message.segment.start,
              end: message.segment.end,
              text: message.segment.text,
            });
            job.onProgress({
              phase: 'transcribing',
              position: message.segment.end,
              duration: durationSeconds,
            });
            break;
          case 'done': {
            settle();
            const { stats } = message;
            const timing = {
              audioSeconds: stats.audioSeconds,
              loadSeconds: loadMs / 1000,
              vadSeconds: stats.vadMs / 1000,
              decodeSeconds: stats.decodeMs / 1000,
              realTimeFactor:
                stats.audioSeconds > 0
                  ? (stats.vadMs + stats.decodeMs) / 1000 / stats.audioSeconds
                  : 0,
              threads,
              whisperVersion,
            };
            console.info(
              `[stt] ${timing.audioSeconds.toFixed(1)} s audio · load ${timing.loadSeconds.toFixed(1)} s · ` +
                `VAD ${timing.vadSeconds.toFixed(1)} s · decode ${timing.decodeSeconds.toFixed(1)} s · ` +
                `${stats.segments} segments · RTF ${timing.realTimeFactor.toFixed(2)} · ${threads} threads`,
            );
            resolve({ spans, timing });
            break;
          }
          case 'error':
            settle();
            reject(new Error(message.message));
            break;
        }
      };
      worker.on('message', onMessage);
      worker.once('exit', onExit);
      const request: ToWorker = {
        type: 'transcribe',
        addonPath,
        modelPath: job.modelPath,
        vadModelPath: job.vadModelPath,
        threads,
        pcmPath: job.pcmPath,
        ...(job.fileKey && { fileKey: job.fileKey.toString('base64') }),
        options: transcribeOptions(),
      };
      worker.postMessage(request);
    });

  return {
    /** Queued: one decode at a time, it already uses every core. */
    transcribe(job: Job, durationSeconds: number) {
      const next = queue.then(() => run(job, durationSeconds));
      queue = next.catch(() => {});
      return next;
    },
    abort() {
      child?.postMessage({ type: 'abort' } satisfies ToWorker);
    },
    dispose() {
      clearTimeout(idle);
      child?.kill();
      child = null;
    },
  };
}
