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
  language: 'vi' as const,
  subLanguage: 'en' as const,
  onProgress: () => {},
});
const stats = { segments: 1, audioSeconds: 10, decodeMs: 900, language: 'vi' };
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
const start = (
  options: {
    missingCpuFlags?: () => string[];
    availableMemory?: () => number | undefined;
    describeSystem?: () => string;
    platform?: NodeJS.Platform;
  } = {},
) => {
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
      segment: { index: 0, start: 0, end: 5, text: 'xin chào' },
    });
    worker!.emit('message', { type: 'done', stats });
    const { spans, timing, suppressedSeconds } = await result;
    expect(spans).toEqual([{ start: 0, end: 5, text: 'xin chào' }]);
    expect(timing).toMatchObject({ audioSeconds: 10, loadSeconds: 0.5, whisperVersion: '1.9.1' });
    expect(timing.realTimeFactor).toBeCloseTo(0.09, 5);
    expect(suppressedSeconds).toBe(0);
  });

  it('asks the engine for the language the meeting is in and reports the one it used', async () => {
    const result = start().transcribe({ ...job(), language: 'auto' }, 10);
    await tick();
    const [worker] = workers;
    expect(transcribeMessages(worker!)[0]).toMatchObject({ options: { language: 'auto' } });
    worker!.emit('message', { type: 'loaded', loadMs: 0, whisperVersion: '' });
    worker!.emit('message', { type: 'done', stats: { ...stats, language: 'en' } });
    await expect(result).resolves.toMatchObject({ language: 'en' });
  });

  it('listens for the languages spoken only when no main language was chosen', async () => {
    const chosen = start().transcribe(job(), 10);
    await tick();
    expect(transcribeMessages(workers[0]!)[0]).not.toHaveProperty('listen');
    workers[0]!.emit('message', { type: 'done', stats });
    await chosen;

    const open = start().transcribe({ ...job(), language: 'auto' }, 10);
    await tick();
    expect(transcribeMessages(workers[1]!)[0]).toMatchObject({
      listen: { length: 10, stride: 30, audioCtx: 500 },
    });
    workers[1]!.emit('message', { type: 'done', stats });
    await open;
  });

  it('reports the listening as its own phase, and the languages it found other than the main one', async () => {
    const onProgress = vi.fn<(progress: unknown) => void>();
    const result = start().transcribe({ ...job(), language: 'auto', onProgress }, 100);
    await tick();
    const [worker] = workers;
    worker!.emit('message', { type: 'loaded', loadMs: 0, whisperVersion: '' });
    worker!.emit('message', { type: 'listening', percent: 50 });
    worker!.emit('message', {
      type: 'segment',
      segment: { index: 0, start: 40, end: 48, text: 'hỏi những gì nước của anh có thể làm' },
    });
    worker!.emit('message', {
      type: 'redone',
      redone: [
        {
          stretch: { start: 40, end: 48, language: 'en' },
          segments: [{ start: 40, end: 48, text: 'ask what you can do for your country' }],
        },
        { stretch: { start: 70, end: 80, language: 'ja' }, segments: [] },
        {
          stretch: { start: 90, end: 100 },
          segments: [{ start: 90, end: 100, text: 'nghe lại được rồi' }],
        },
      ],
    });
    worker!.emit('message', { type: 'done', stats });
    const { spans, otherLanguages, recoveredSeconds } = await result;
    expect(onProgress).toHaveBeenCalledWith({ phase: 'listening', position: 50, duration: 100 });
    expect(spans.map((s) => s.text)).toEqual([
      'ask what you can do for your country',
      'nghe lại được rồi',
    ]);
    // the stretch nothing healthy came back for is not counted; the lost one is a recovery, not a language
    expect(otherLanguages).toEqual([{ language: 'en', seconds: 8 }]);
    expect(recoveredSeconds).toBe(10);
  });

  it('drops a sentence the model invented over a whole window and says how long it was', async () => {
    const onProgress = vi.fn<(progress: unknown) => void>();
    const result = start().transcribe({ ...job(), onProgress }, 100);
    await tick();
    const [worker] = workers;
    worker!.emit('message', { type: 'loaded', loadMs: 0, whisperVersion: '' });
    worker!.emit('message', { type: 'progress', percent: 40 });
    worker!.emit('message', {
      type: 'segment',
      segment: { index: 0, start: 0, end: 30, text: 'Hãy subscribe cho kênh Ghiền Mì Gõ' },
    });
    worker!.emit('message', {
      type: 'segment',
      segment: { index: 1, start: 30, end: 34, text: 'Vậy cái lúc mà xét đóng bát.' },
    });
    worker!.emit('message', { type: 'done', stats });
    const { spans, suppressedSeconds } = await result;
    expect(spans).toEqual([{ start: 30, end: 34, text: 'Vậy cái lúc mà xét đóng bát.' }]);
    expect(suppressedSeconds).toBe(30);
    expect(onProgress).toHaveBeenCalledWith({ phase: 'transcribing', position: 40, duration: 100 });
  });

  it('reports the second pass as a phase of its own', async () => {
    const onProgress = vi.fn<(progress: unknown) => void>();
    const result = start().transcribe({ ...job(), onProgress }, 600);
    await tick();
    const [worker] = workers;
    worker!.emit('message', { type: 'loaded', loadMs: 0, whisperVersion: '' });
    worker!.emit('message', { type: 'progress', percent: 100 });
    worker!.emit('message', { type: 'checking', percent: 25 });
    worker!.emit('message', { type: 'done', stats });
    await result;
    expect(onProgress).toHaveBeenLastCalledWith({ phase: 'checking', position: 25, duration: 100 });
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

  it('names a processor that cannot run the addon (Windows illegal-instruction exit) and other crashes', async () => {
    const svc = start({ platform: 'win32' });
    const noAvx2 = svc.transcribe(job('a'), 10);
    const first = caught(noAvx2);
    await tick();
    workers[0]!.emit('exit', 0xc000001d);
    expect(await first).toMatchObject({ code: 'cpu-unsupported' });

    const crash = svc.transcribe(job('b'), 10);
    const second = caught(crash);
    await tick();
    workers[1]!.emit('exit', 0xc0000005);
    expect(await second).toMatchObject({
      code: 'crashed',
      detail: 'exit code 0xc0000005; while loading the model',
    });
  });

  it('reads a Linux crash by its signal and adds what the worker last wrote', async () => {
    const result = start({ platform: 'linux' }).transcribe(job(), 10);
    const error = caught(result);
    await tick();
    workers[0]!.stderr.emit('data', Buffer.from('ggml: out of range\nGGML_ASSERT failed\n'));
    workers[0]!.emit('exit', 134);
    expect(await error).toMatchObject({
      code: 'crashed',
      detail: 'SIGABRT, exit code 134: GGML_ASSERT failed; while loading the model',
    });
  });

  it('says where the job had got to and what the machine had when the process dies', async () => {
    const svc = start({
      platform: 'linux',
      describeSystem: () => '1.1 GB available of 3.8 GB, swap 0.0 GB',
    });
    const early = caught(svc.transcribe(job('a'), 10));
    await tick();
    workers[0]!.emit('exit', 133);
    expect(await early).toMatchObject({
      code: 'out-of-memory',
      detail:
        'SIGTRAP, exit code 133; while loading the model; memory: 1.1 GB available of 3.8 GB, swap 0.0 GB',
    });

    const late = caught(svc.transcribe(job('b'), 100));
    await tick();
    workers[1]!.emit('message', { type: 'loaded', loadMs: 0, whisperVersion: '' });
    workers[1]!.emit('message', { type: 'progress', percent: 40 });
    workers[1]!.emit('exit', 133);
    expect(await late).toMatchObject({
      detail: expect.stringContaining('while transcribing, 40% done'),
    });
  });

  it('refuses before starting a worker when there is not the memory for the model', async () => {
    const result = start({ availableMemory: () => 1.2 * 1024 ** 3 }).transcribe(job(), 60);
    const error = await caught(result);
    expect(error).toMatchObject({ code: 'out-of-memory', detail: '1.2 GB free, 1.6 GB needed' });
    expect(workers).toHaveLength(0);
  });

  it('runs when the memory is enough, or when the system does not say', async () => {
    const enough = start({ availableMemory: () => 4 * 1024 ** 3 }).transcribe(job(), 60);
    await tick();
    workers[0]!.emit('message', { type: 'done', stats });
    await expect(enough).resolves.toMatchObject({ spans: [] });
    service.dispose();
    workers.length = 0;
    const unknown = start({ availableMemory: () => undefined }).transcribe(job(), 60);
    await tick();
    workers[0]!.emit('message', { type: 'done', stats });
    await expect(unknown).resolves.toMatchObject({ spans: [] });
  });

  it('refuses before starting a worker when the CPU cannot run the addon', async () => {
    const result = start({ missingCpuFlags: () => ['fma', 'bmi2'] }).transcribe(job(), 10);
    const error = await caught(result);
    expect(error).toBeInstanceOf(TranscribeError);
    expect(error).toMatchObject({ code: 'cpu-unsupported', detail: 'missing fma, bmi2' });
    expect(workers).toHaveLength(0);
  });
});
