import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActor } from 'xstate';
import {
  cancelled,
  type CaptureRecorder,
  createCaptureMachine,
  type ProcessMeeting,
  unavailableProcessing,
} from './capture-machine';

// ten steps of 10% every 700 ms, then a finished meeting
const steppedProcessing: ProcessMeeting = ({ onProgress, onDone }) => {
  let percent = 0;
  const timer = setInterval(() => {
    percent = Math.min(100, percent + 10);
    onProgress(percent);
    if (percent === 100) {
      clearInterval(timer);
      onDone({ meetingId: 'rec-1' });
    }
  }, 700);
  return () => clearInterval(timer);
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('capture machine', () => {
  it('counts recording time only while running', () => {
    const actor = createActor(createCaptureMachine(steppedProcessing)).start();
    actor.send({ type: 'START', title: ' Sync ', method: 'record' });
    vi.advanceTimersByTime(3000);
    actor.send({ type: 'PAUSE' });
    vi.advanceTimersByTime(5000);
    actor.send({ type: 'RESUME' });
    vi.advanceTimersByTime(2000);
    const snap = actor.getSnapshot();
    expect(snap.matches({ recording: 'running' })).toBe(true);
    expect(snap.context).toMatchObject({ title: 'Sync', elapsed: 5 });
  });

  it('remembers what happened while recording, with the time recorded', () => {
    const actor = createActor(createCaptureMachine(steppedProcessing)).start();
    actor.send({ type: 'START', title: '', method: 'record' });
    vi.advanceTimersByTime(3000);
    actor.send({ type: 'MARK', kind: 'bookmark' });
    actor.send({ type: 'PAUSE' });
    vi.advanceTimersByTime(5000);
    actor.send({ type: 'MARK', kind: 'note' });
    actor.send({ type: 'RESUME' });
    vi.advanceTimersByTime(2000);
    actor.send({ type: 'END' });
    const moments = actor.getSnapshot().context.moments;
    expect(moments.map(({ kind, seconds }) => [kind, seconds])).toEqual([
      ['started', 0],
      ['bookmark', 3],
      ['paused', 3],
      ['note', 3],
      ['resumed', 3],
      ['stopped', 5],
    ]);
    expect(moments.every((m) => !Number.isNaN(Date.parse(m.at)))).toBe(true);
    // a new capture starts a new log; an upload has no recording to log
    vi.advanceTimersByTime(7000);
    actor.send({ type: 'START', title: '', method: 'upload', file: new Blob(['x']) });
    expect(actor.getSnapshot().context.moments).toEqual([]);
  });

  it('renames the meeting while recording and processes it under the new title', () => {
    let processed = '';
    const processor: ProcessMeeting = ({ title }) => {
      processed = title;
      return () => {};
    };
    const actor = createActor(createCaptureMachine(processor)).start();
    actor.send({ type: 'START', title: 'Draft', method: 'record' });
    actor.send({ type: 'RENAME', title: 'Weekly sync' });
    expect(actor.getSnapshot().context.title).toBe('Weekly sync');
    actor.send({ type: 'END' });
    actor.send({ type: 'RENAME', title: 'Too late' });
    expect(processed).toBe('Weekly sync');
    expect(actor.getSnapshot().context.title).toBe('Weekly sync');
  });

  it('processes after the recording ends and becomes ready at 100%', () => {
    const actor = createActor(createCaptureMachine(steppedProcessing)).start();
    actor.send({ type: 'START', title: '', method: 'record' });
    actor.send({ type: 'END' });
    expect(actor.getSnapshot().value).toBe('processing');
    vi.advanceTimersByTime(3500);
    expect(actor.getSnapshot().context.progress).toBe(50);
    vi.advanceTimersByTime(3500);
    expect(actor.getSnapshot().value).toBe('ready');
  });

  it('uploads go straight to processing with the chosen file', () => {
    const stop = vi.fn<() => void>();
    const file = new Blob(['RIFF']);
    const processor: ProcessMeeting = ({ onProgress, method, file: received }) => {
      expect(method).toBe('upload');
      expect(received).toBe(file);
      onProgress(40);
      return stop;
    };
    const actor = createActor(createCaptureMachine(processor)).start();
    actor.send({ type: 'START', title: 'Call', method: 'upload', file });
    expect(actor.getSnapshot().context.progress).toBe(40);
    actor.stop();
    expect(stop).toHaveBeenCalled();
  });

  it('passes the audio source choice to the recorder', () => {
    const recorder = fakeRecorder();
    const actor = createActor(createCaptureMachine(steppedProcessing, recorder)).start();
    actor.send({ type: 'START', title: '', method: 'join', systemAudio: false });
    actor.send({ type: 'END' });
    vi.advanceTimersByTime(7000);
    actor.send({ type: 'DISMISS' });
    actor.send({ type: 'START', title: '', method: 'record' });
    expect(recorder.calls.filter((c) => c.startsWith('start'))).toEqual([
      'start:join:mic',
      'start:record:mic+system',
    ]);
  });

  it('fails honestly when the host cannot process captures', () => {
    const actor = createActor(createCaptureMachine(unavailableProcessing)).start();
    actor.send({ type: 'START', title: '', method: 'upload' });
    const { value, context } = actor.getSnapshot();
    expect(value).toBe('failed');
    expect(context.error).toMatch(/desktop app/);
  });

  it('drives the host recorder: start, pause, resume, stop on END', async () => {
    const recorder = fakeRecorder();
    const actor = createActor(createCaptureMachine(steppedProcessing, recorder)).start();
    actor.send({ type: 'START', title: '', method: 'record' });
    actor.send({ type: 'PAUSE' });
    actor.send({ type: 'RESUME' });
    actor.send({ type: 'END' });
    await Promise.resolve();
    expect(recorder.calls).toEqual(['start:record:mic+system', 'pause', 'resume', 'stop']);
  });

  it('leaves methods the recorder does not handle alone', () => {
    const recorder = fakeRecorder();
    const actor = createActor(createCaptureMachine(steppedProcessing, recorder)).start();
    actor.send({ type: 'START', title: '', method: 'link' });
    actor.send({ type: 'END' });
    expect(recorder.calls).toEqual([]);
  });

  it('fails a recording that cannot start, without offering a retry', async () => {
    const recorder = fakeRecorder(() => Promise.reject(new Error('Microphone access is blocked')));
    const actor = createActor(createCaptureMachine(steppedProcessing, recorder)).start();
    actor.send({ type: 'START', title: '', method: 'record' });
    await vi.waitFor(() => expect(actor.getSnapshot().value).toBe('failed'));
    expect(actor.getSnapshot().context.error).toBe('Microphone access is blocked');
    actor.send({ type: 'RETRY' });
    expect(actor.getSnapshot().value).toBe('failed');
    actor.send({ type: 'DISMISS' });
    expect(actor.getSnapshot().value).toBe('idle');
    expect(recorder.calls.at(-1)).toBe('discard');
  });

  it('retries failed processing, then finishes with the real meeting', () => {
    let attempt = 0;
    const processor: ProcessMeeting = ({ onDone, onError }) => {
      attempt += 1;
      if (attempt === 1) onError('Model is not downloaded');
      else onDone({ meetingId: 'rec-1' });
      return () => {};
    };
    const actor = createActor(createCaptureMachine(processor)).start();
    actor.send({ type: 'START', title: '', method: 'upload' });
    expect(actor.getSnapshot().value).toBe('failed');
    actor.send({ type: 'RETRY' });
    expect(actor.getSnapshot().value).toBe('ready');
    expect(actor.getSnapshot().context.result?.meetingId).toBe('rec-1');
  });

  it('ignores START while a recording is running', () => {
    const actor = createActor(createCaptureMachine(steppedProcessing)).start();
    actor.send({ type: 'START', title: 'First', method: 'record' });
    actor.send({ type: 'START', title: 'Second', method: 'upload' });
    expect(actor.getSnapshot().context.title).toBe('First');
    expect(actor.getSnapshot().matches('recording')).toBe(true);
  });

  it('cancels processing: the work stops, the take is kept and can be tried again', () => {
    let stopped = 0;
    const processor: ProcessMeeting = () => () => {
      stopped++;
    };
    const recorder = fakeRecorder();
    const actor = createActor(createCaptureMachine(processor, recorder)).start();
    actor.send({ type: 'START', title: '', method: 'record' });
    actor.send({ type: 'END' });
    actor.send({ type: 'CANCEL' });
    const snap = actor.getSnapshot();
    expect(snap.value).toBe('failed');
    expect(snap.context).toMatchObject({ error: cancelled(), failedWhile: 'processing' });
    expect(stopped).toBe(1);
    expect(recorder.calls).not.toContain('discard');
    actor.send({ type: 'RETRY' });
    expect(actor.getSnapshot().value).toBe('processing');
  });

  it('ignores START while processing', () => {
    const actor = createActor(createCaptureMachine(steppedProcessing)).start();
    actor.send({ type: 'START', title: 'First', method: 'upload' });
    actor.send({ type: 'START', title: 'Second', method: 'record' });
    expect(actor.getSnapshot().matches('processing')).toBe(true);
    expect(actor.getSnapshot().context.title).toBe('First');
  });
});

function fakeRecorder(start: () => Promise<void> = () => Promise.resolve()) {
  const calls: string[] = [];
  const recorder: CaptureRecorder & { calls: string[] } = {
    calls,
    records: (method) => method === 'record' || method === 'join',
    systemAudio: true,
    start: (method, { systemAudio }) => {
      calls.push(`start:${method}:${systemAudio ? 'mic+system' : 'mic'}`);
      return start();
    },
    pause: () => calls.push('pause'),
    resume: () => calls.push('resume'),
    stop: () => calls.push('stop'),
    discard: () => calls.push('discard'),
  };
  return recorder;
}
