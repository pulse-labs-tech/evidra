import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ToWorker } from './stt-protocol';

// a stand-in for Electron's utility process: records what main sends, lets a test play the worker
const { workers, FakeWorker } = await vi.hoisted(async () => {
  const { EventEmitter } = await import('node:events');
  class FakeWorker extends EventEmitter {
    sent: ToWorker[] = [];
    stderr = new EventEmitter();
    stdout = new EventEmitter();
    postMessage(message: ToWorker) {
      this.sent.push(message);
    }
    kill() {}
  }
  return { workers: [] as FakeWorker[], FakeWorker };
});
vi.mock('electron', () => ({
  utilityProcess: {
    fork: vi.fn<() => unknown>(() => {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker;
    }),
  },
}));

const { createTranscriptionService } = await import('./transcription');
const { TranscribeError } = await import('./transcribe-error');

const job = (name = 'a') => ({
  pcmPath: `${name}.f32`,
  modelPath: 'model.bin',
  vadModelPath: 'vad.bin',
  onProgress: () => {},
});
const stats = { segments: 1, audioSeconds: 10, vadMs: 100, decodeMs: 900 };
/** The error a promise ends with (null if it resolves); started at once so nothing is left unhandled. */
const caught = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (error: unknown) => error,
  );
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const transcribeMessages = (worker: InstanceType<typeof FakeWorker>) =>
  worker.sent.filter((m) => m.type === 'transcribe');
const aborts = (worker: InstanceType<typeof FakeWorker>) =>
  worker.sent.filter((m) => m.type === 'abort');

let service: ReturnType<typeof createTranscriptionService>;
const start = (options: { supportsCpu?: () => boolean } = {}) => {
  service = createTranscriptionService({
    workerPath: 'worker.js',
    addonPath: 'addon.node',
    ...options,
  });
  return service;
};

afterEach(() => {
  service?.dispose();
  workers.length = 0;
});

describe('transcription service', () => {
  it('runs a job and resolves with its spans and timing', async () => {
    const result = start().transcribe(job(), 10);
    await tick();
    const [worker] = workers;
    worker!.emit('message', { type: 'loaded', loadMs: 500, whisperVersion: '1.9.1' });
    worker!.emit('message', {
      type: 'segment',
      segment: { index: 0, total: 1, start: 0, end: 5, text: 'xin chào' },
    });
    worker!.emit('message', { type: 'done', stats });
    const { spans, timing } = await result;
    expect(spans).toEqual([{ start: 0, end: 5, text: 'xin chào' }]);
    expect(timing).toMatchObject({ audioSeconds: 10, loadSeconds: 0.5, whisperVersion: '1.9.1' });
  });

  it('cancelling a job that is waiting never starts it and leaves the running one alone', async () => {
    const svc = start();
    const first = svc.transcribe(job('a'), 10);
    const waiting = new AbortController();
    const second = svc.transcribe(job('b'), 10, waiting.signal);
    const secondError = caught(second);
    await tick();
    const [worker] = workers;
    expect(transcribeMessages(worker!)).toHaveLength(1);

    waiting.abort();
    expect(aborts(worker!)).toHaveLength(0); // the running decode was not touched

    worker!.emit('message', { type: 'done', stats });
    await first;
    expect(await secondError).toMatchObject({ code: 'cancelled' });
    await tick();
    expect(transcribeMessages(worker!)).toHaveLength(1); // b never reached the worker
  });

  it('cancelling the running job tells the worker, and the job ends as cancelled', async () => {
    const running = new AbortController();
    const result = start().transcribe(job(), 10, running.signal);
    const error = caught(result);
    await tick();
    const [worker] = workers;
    running.abort();
    expect(aborts(worker!)).toHaveLength(1);
    // the addon's own wording does not matter: main knows it asked for the cancel
    worker!.emit('message', { type: 'error', message: 'whatever the addon says' });
    expect(await error).toMatchObject({ code: 'cancelled' });
  });

  it('keeps the worker message as the detail of an ordinary failure', async () => {
    const result = start().transcribe(job(), 10);
    const error = caught(result);
    await tick();
    workers[0]!.emit('message', { type: 'error', message: 'Could not load the speech model' });
    expect(await error).toMatchObject({
      code: 'failed',
      detail: 'Could not load the speech model',
    });
  });

  it('a job cancelled after it is done changes nothing', async () => {
    const controller = new AbortController();
    const result = start().transcribe(job(), 10, controller.signal);
    await tick();
    workers[0]!.emit('message', { type: 'done', stats });
    await result;
    controller.abort();
    expect(aborts(workers[0]!)).toHaveLength(0);
  });

  it('names a processor without AVX2 (Windows illegal-instruction exit) and other crashes', async () => {
    const svc = start();
    const noAvx2 = svc.transcribe(job('a'), 10);
    const first = caught(noAvx2);
    await tick();
    workers[0]!.emit('exit', 0xc000001d);
    expect(await first).toMatchObject({ code: 'no-avx2' });

    const crash = svc.transcribe(job('b'), 10);
    const second = caught(crash);
    await tick();
    workers[1]!.emit('exit', 139);
    expect(await second).toMatchObject({ code: 'crashed', detail: 'exit code 139' });
  });

  it('refuses before starting a worker when the CPU cannot run the addon', async () => {
    const result = start({ supportsCpu: () => false }).transcribe(job(), 10);
    const error = await caught(result);
    expect(error).toBeInstanceOf(TranscribeError);
    expect(error).toMatchObject({ code: 'no-avx2' });
    expect(workers).toHaveLength(0);
  });
});
