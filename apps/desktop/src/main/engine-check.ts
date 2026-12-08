// `evidra --engine-check` (optionally `=<model file>`): runs the app's own transcription path, the
// worker process, the addon and the model, over 20 s of audio, and says what happened. For a machine we
// cannot look at: a person on Linux whose transcription stops sends the output (also written to
// engine-check.txt in the app's data folder) and the cause is in it. CI runs it against the installed
// package, so a build that cannot transcribe on Linux is found before a person finds it.

import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TranscribeProgress, TranscriptResult } from '../shared/api';
import { toTranscribeFailure } from './transcribe-error';

/** The part of the transcription service the check uses. */
type Service = {
  transcribe(
    job: {
      pcmPath: string;
      modelPath: string;
      onProgress: (progress: TranscribeProgress) => void;
    },
    durationSeconds: number,
  ): Promise<TranscriptResult>;
};

const SAMPLE_RATE = 16_000;

/** Quiet noise, the same every run: the engine decodes it as it would speech, and nothing depends on a voice. */
function noise(seconds: number) {
  const samples = new Float32Array(seconds * SAMPLE_RATE);
  let seed = 1;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = (seed / 2 ** 32 - 0.5) * 0.04;
  }
  return samples;
}

/** Exit code: 0 it transcribed, 1 it failed, 2 there is no model to try. */
export async function runEngineCheck({
  service,
  modelPath,
  describe,
  log,
  seconds = 20,
}: {
  service: Service;
  modelPath: string;
  /** what the machine and the app are, one line each */
  describe: () => string[];
  log: (line: string) => void;
  seconds?: number;
}): Promise<number> {
  for (const line of describe()) log(line);
  const model = await stat(modelPath).catch(() => undefined);
  if (!model) {
    log(`FAILED: no speech model at ${modelPath}. Download it in Settings first.`);
    return 2;
  }
  log(`model: ${modelPath} (${(model.size / 1024 ** 2).toFixed(0)} MB)`);

  const dir = await mkdtemp(join(tmpdir(), 'evidra-engine-check-'));
  try {
    const pcmPath = join(dir, 'check.f32');
    await writeFile(pcmPath, Buffer.from(noise(seconds).buffer));
    const started = performance.now();
    let phase = '';
    let quarter = -1;
    const result = await service.transcribe(
      {
        pcmPath,
        modelPath,
        onProgress: (progress) => {
          if (progress.phase !== phase) {
            phase = progress.phase;
            log(`${phase}…`);
          }
          const reached = Math.floor((4 * progress.position) / Math.max(1, progress.duration));
          if (progress.phase === 'transcribing' && reached > quarter) {
            quarter = reached;
            log(`  ${Math.min(100, reached * 25)}%`);
          }
        },
      },
      seconds,
    );
    const { timing } = result;
    log(
      `OK: ${seconds} s of audio in ${((performance.now() - started) / 1000).toFixed(1)} s ` +
        `(model load ${timing.loadSeconds.toFixed(1)} s, decode ${timing.decodeSeconds.toFixed(1)} s, ` +
        `${timing.threads} threads, whisper.cpp ${timing.whisperVersion}), ${result.spans.length} segment(s)`,
    );
    return 0;
  } catch (error) {
    const failure = toTranscribeFailure(error);
    log(`FAILED: ${failure.code}: ${failure.detail}`);
    return 1;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
