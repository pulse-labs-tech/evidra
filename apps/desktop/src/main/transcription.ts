// Runs transcription jobs in a utility process (stt-worker.ts), one at a time.
// The process keeps Whisper large-v3-turbo (Vietnamese fine-tune) loaded between jobs and is ended after
// IDLE_MS without work, which also frees the ~2 GB the model holds.

import { utilityProcess, type UtilityProcess } from 'electron';
import { availableParallelism } from 'node:os';
import type { SubLanguage, TranscriptLanguage } from '@evidra/core';
import {
  applyRedecoded,
  decodeThreads,
  dropFabricated,
  gigabytes,
  joinCutLines,
  LISTEN,
  memoryNeeded,
  redecodeAttempts,
  suppressedSeconds,
  transcribeOptions,
  WHISPER_DECODE,
} from '@evidra/stt';
import type { TranscribeProgress, TranscriptResult } from '../shared/api';
import type { FromWorker, ToWorker } from './stt-protocol';
import { TranscribeError } from './transcribe-error';
import { workerExitError } from './worker-exit';

const IDLE_MS = 10 * 60_000;
/** How much of the worker's stderr is kept: its last line says why it died (a failed assertion). */
const STDERR_KEPT = 2000;

type Job = {
  pcmPath: string;
  fileKey?: Buffer;
  modelPath: string;
  /** the main language of the meeting (a Whisper code, or `auto`) */
  language: TranscriptLanguage;
  /** the language words are mixed in from, or `none` */
  subLanguage: SubLanguage;
  onProgress: (progress: TranscribeProgress) => void;
};

export function createTranscriptionService({
  workerPath,
  addonPath,
  missingCpuFlags = () => [],
  availableMemory = () => undefined,
  describeSystem = () => '',
  platform = process.platform,
}: {
  workerPath: string;
  addonPath: string;
  /** bytes a new allocation can still get; undefined when the system does not say (never blocks) */
  availableMemory?: () => number | undefined;
  /** the instruction sets the processor lacks for the addon (none: it can run it), checked before a worker is started */
  missingCpuFlags?: () => string[];
  /** what the system has free, in a line: it goes into the error of a process that died */
  describeSystem?: () => string;
  platform?: NodeJS.Platform;
}) {
  let child: UtilityProcess | null = null;
  let idle: NodeJS.Timeout | undefined;
  let whisperVersion = '';
  let queue: Promise<unknown> = Promise.resolve();
  const threads = decodeThreads(availableParallelism());
  /** what each worker has written to stderr (the tail), for the error when it dies */
  const stderrOf = new WeakMap<UtilityProcess, string>();

  const spawn = () => {
    const worker = utilityProcess.fork(workerPath, [], {
      serviceName: 'Evidra transcription',
      stdio: 'pipe',
    });
    worker.stderr?.on('data', (chunk: Buffer) => {
      const text = chunk.toString();
      console.warn(`[stt] ${text.trim()}`);
      stderrOf.set(worker, `${stderrOf.get(worker) ?? ''}${text}`.slice(-STDERR_KEPT));
    });
    // a pipe nobody reads fills up and stalls the process that writes to it
    worker.stdout?.on('data', () => {});
    worker.once('exit', () => {
      if (child === worker) child = null;
    });
    return worker;
  };

  const run = (job: Job, durationSeconds: number, signal?: AbortSignal) =>
    new Promise<TranscriptResult>((resolve, reject) => {
      clearTimeout(idle);
      const worker = (child ??= spawn());
      let heard: TranscriptResult['spans'] = [];
      let recovered = 0;
      /** seconds heard in another language and transcribed in it, by language */
      const other = new Map<string, number>();
      let loadMs = 0;
      // where the job had got to: a worker that dies says nothing, and this is what tells the model load from the decode
      let stage = 'loading the model';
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
        const system = describeSystem();
        reject(
          workerExitError(
            code,
            platform,
            stderrOf.get(worker),
            `while ${stage}${system ? `; memory: ${system}` : ''}`,
          ),
        );
      };
      const onMessage = (message: FromWorker) => {
        switch (message.type) {
          case 'loaded':
            stage = 'reading the recording';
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
          case 'redone':
            heard = applyRedecoded(heard, message.redone);
            for (const { stretch, segments } of message.redone) {
              if (!segments.length) continue;
              // a stretch with a language of its own was in another one; the rest were lost and heard again
              if (stretch.language) {
                other.set(
                  stretch.language,
                  (other.get(stretch.language) ?? 0) + stretch.end - stretch.start,
                );
              } else recovered += stretch.end - stretch.start;
            }
            break;
          case 'listening':
            stage = `listening for the languages spoken, ${message.percent}% done`;
            job.onProgress({
              phase: 'listening',
              position: (durationSeconds * message.percent) / 100,
              duration: durationSeconds,
            });
            break;
          case 'checking':
            stage = `hearing lost stretches again, ${message.percent}% done`;
            job.onProgress({ phase: 'checking', position: message.percent, duration: 100 });
            break;
          case 'progress':
            stage = `transcribing, ${message.percent}% done`;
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
            resolve({
              // a sentence our 80-character cut split across two lines is one line again
              spans: joinCutLines(spans, WHISPER_DECODE.maxSegmentChars),
              language: stats.language,
              timing,
              suppressedSeconds: suppressed,
              recoveredSeconds: Math.round(recovered),
              otherLanguages: [...other]
                .map(([language, seconds]) => ({ language, seconds: Math.round(seconds) }))
                .toSorted((a, b) => b.seconds - a.seconds),
            });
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
        options: transcribeOptions(job.language),
        attempts: redecodeAttempts(job.subLanguage),
        // no main language chosen: the languages spoken are listened for, and each is decoded in its own
        ...(job.language === 'auto' && { listen: LISTEN }),
      };
      worker.postMessage(request);
    });

  return {
    /**
     * Queued: one decode at a time, it already uses every core. Aborting `signal` cancels this job
     * only: a decode already running is stopped, a job still in the queue is dropped.
     */
    transcribe(job: Job, durationSeconds: number, signal?: AbortSignal) {
      // a worker that cannot get its memory is stopped by Chromium with no message (worker-exit.ts):
      // say so before the model is read, unless a worker already holds it
      const free = availableMemory();
      const needed = memoryNeeded(durationSeconds);
      if (!child && free !== undefined && free < needed) {
        return Promise.reject(
          new TranscribeError(
            'out-of-memory',
            `${gigabytes(free)} free, ${gigabytes(needed)} needed`,
          ),
        );
      }
      const missing = missingCpuFlags();
      if (missing.length) {
        return Promise.reject(
          new TranscribeError('cpu-unsupported', `missing ${missing.join(', ')}`),
        );
      }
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
