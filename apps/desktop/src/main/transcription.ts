// Runs transcription jobs in a utility process (stt-worker.ts), one at a time.
// The process keeps Whisper large-v3 loaded between jobs and is ended after
// IDLE_MS without work, which also frees the ~2 GB the model holds.

import { utilityProcess, type UtilityProcess } from 'electron';
import { availableParallelism } from 'node:os';
import { decodeThreads, dropFabricated, suppressedSeconds, transcribeOptions } from '@evidra/stt';
import type { TranscribeProgress, TranscriptResult } from '../shared/api';
import type { FromWorker, ToWorker } from './stt-protocol';
import { TranscribeError } from './transcribe-error';

const IDLE_MS = 10 * 60_000;
/** Windows STATUS_ILLEGAL_INSTRUCTION: the addon is built for AVX2 CPUs. */
const ILLEGAL_INSTRUCTION = 0xc000001d;

const stoppedError = (code: number) =>
  code >>> 0 === ILLEGAL_INSTRUCTION
    ? new TranscribeError('no-avx2')
    : new TranscribeError('crashed', `exit code ${code}`);

type Job = {
  pcmPath: string;
  fileKey?: Buffer;
  modelPath: string;
  onProgress: (progress: TranscribeProgress) => void;
};

export function createTranscriptionService({
  workerPath,
  addonPath,
  supportsCpu = () => true,
}: {
  workerPath: string;
  addonPath: string;
  /** false when the processor cannot run the addon: checked before a worker is started */
  supportsCpu?: () => boolean;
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
    // a pipe nobody reads fills up and stalls the process that writes to it
    process.stdout?.on('data', () => {});
    process.once('exit', () => {
      if (child === process) child = null;
    });
    return process;
  };

  const run = (job: Job, durationSeconds: number, signal?: AbortSignal) =>
    new Promise<TranscriptResult>((resolve, reject) => {
      clearTimeout(idle);
      const worker = (child ??= spawn());
      const heard: TranscriptResult['spans'] = [];
      let loadMs = 0;
      job.onProgress({ phase: 'loading', position: 0, duration: durationSeconds });

      // cancelling a job that is running stops the decode; one still waiting never starts (transcribe)
      const onAbort = () => worker.postMessage({ type: 'abort' } satisfies ToWorker);
      signal?.addEventListener('abort', onAbort, { once: true });

      const settle = () => {
        signal?.removeEventListener('abort', onAbort);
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
            heard.push({
              start: message.segment.start,
              end: message.segment.end,
              text: message.segment.text,
            });
            break;
          case 'progress':
            // whisper reports the share of the audio it has passed
            job.onProgress({
              phase: 'transcribing',
              position: (durationSeconds * message.percent) / 100,
              duration: durationSeconds,
            });
            break;
          case 'done': {
            settle();
            const { stats } = message;
            const { kept: spans, suppressed: dropped } = dropFabricated(heard);
            const suppressed = Math.round(suppressedSeconds(dropped));
            const timing = {
              audioSeconds: stats.audioSeconds,
              loadSeconds: loadMs / 1000,
              decodeSeconds: stats.decodeMs / 1000,
              realTimeFactor:
                stats.audioSeconds > 0 ? stats.decodeMs / 1000 / stats.audioSeconds : 0,
              threads,
              whisperVersion,
            };
            console.info(
              `[stt] ${timing.audioSeconds.toFixed(1)} s audio · load ${timing.loadSeconds.toFixed(1)} s · ` +
                `decode ${timing.decodeSeconds.toFixed(1)} s · ` +
                `${stats.segments} segments (${suppressed} s dropped) · RTF ${timing.realTimeFactor.toFixed(2)} · ${threads} threads`,
            );
            resolve({ spans, timing, suppressedSeconds: suppressed });
            break;
          }
          case 'error':
            settle();
            // the worker's text is the addon's own; whether it was a cancel is known here, not guessed from it
            reject(
              signal?.aborted
                ? new TranscribeError('cancelled')
                : new TranscribeError('failed', message.message),
            );
            break;
        }
      };
      worker.on('message', onMessage);
      worker.once('exit', onExit);
      const request: ToWorker = {
        type: 'transcribe',
        addonPath,
        modelPath: job.modelPath,
        threads,
        pcmPath: job.pcmPath,
        ...(job.fileKey && { fileKey: job.fileKey.toString('base64') }),
        options: transcribeOptions(),
      };
      worker.postMessage(request);
    });

  return {
    /**
     * Queued: one decode at a time, it already uses every core. Aborting `signal` cancels this job
     * only: a decode already running is stopped, a job still in the queue is dropped.
     */
    transcribe(job: Job, durationSeconds: number, signal?: AbortSignal) {
      if (!supportsCpu()) return Promise.reject(new TranscribeError('no-avx2'));
      const next = queue.then(() => {
        if (signal?.aborted) throw new TranscribeError('cancelled');
        return run(job, durationSeconds, signal);
      });
      queue = next.catch(() => {});
      return next;
    },
    dispose() {
      clearTimeout(idle);
      child?.kill();
      child = null;
    },
  };
}
