import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import type { TranscribeProgress, TranscriptResult } from '../shared/api';
import { runEngineCheck } from './engine-check';
import { TranscribeError } from './transcribe-error';

/** a file that exists, standing in for the model */
const THIS_FILE = fileURLToPath(import.meta.url);
const timing = {
  audioSeconds: 20,
  loadSeconds: 1.5,
  decodeSeconds: 18,
  realTimeFactor: 0.9,
  threads: 6,
  whisperVersion: '1.9.1',
};
const result: TranscriptResult = {
  spans: [],
  timing,
  language: 'vi',
  suppressedSeconds: 0,
  recoveredSeconds: 0,
  otherLanguages: [],
};

const run = async (
  transcribe: (
    job: { pcmPath: string; onProgress: (p: TranscribeProgress) => void },
    seconds: number,
  ) => Promise<TranscriptResult>,
  modelPath = THIS_FILE,
) => {
  const lines: string[] = [];
  const code = await runEngineCheck({
    service: { transcribe },
    modelPath,
    describe: () => ['Evidra test'],
    log: (line) => lines.push(line),
    seconds: 20,
  });
  return { code, lines };
};

describe('runEngineCheck', () => {
  it('describes the machine, decodes 20 s of audio through the service and reports the timing', async () => {
    const seen: { size: number; seconds: number }[] = [];
    const { code, lines } = await run(async (job, seconds) => {
      seen.push({ size: (await stat(job.pcmPath)).size, seconds });
      job.onProgress({ phase: 'loading', position: 0, duration: 20 });
      job.onProgress({ phase: 'transcribing', position: 10, duration: 20 });
      return result;
    });
    expect(code).toBe(0);
    // 20 s of 16 kHz float32
    expect(seen).toEqual([{ size: 20 * 16_000 * 4, seconds: 20 }]);
    expect(lines[0]).toBe('Evidra test');
    expect(lines).toContain('loading…');
    expect(lines).toContain('  50%');
    expect(lines.at(-1)).toMatch(
      /^OK: 20 s of audio in .* whisper\.cpp 1\.9\.1\), 0 segment\(s\)$/,
    );
  });

  it('says what stopped it, with the detail of the failure', async () => {
    const { code, lines } = await run(async () => {
      throw new TranscribeError('out-of-memory', 'SIGTRAP, exit code 133; while loading the model');
    });
    expect(code).toBe(1);
    expect(lines.at(-1)).toBe(
      'FAILED: out-of-memory: SIGTRAP, exit code 133; while loading the model',
    );
  });

  it('does not start a worker when there is no model to load', async () => {
    const transcribe = vi.fn<() => Promise<TranscriptResult>>();
    const { code, lines } = await run(transcribe, '/nowhere/model.bin');
    expect(code).toBe(2);
    expect(transcribe).not.toHaveBeenCalled();
    expect(lines.at(-1)).toMatch(/^FAILED: no speech model at \/nowhere\/model\.bin/);
  });
});
