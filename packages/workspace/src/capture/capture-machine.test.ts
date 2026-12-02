import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActor } from 'xstate';
import { createCaptureMachine, type ProcessMeeting } from './capture-machine';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('capture machine', () => {
  it('counts recording time only while running', () => {
    const actor = createActor(createCaptureMachine()).start();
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

  it('processes after the recording ends and becomes ready at 100%', () => {
    const actor = createActor(createCaptureMachine()).start();
    actor.send({ type: 'START', title: '', method: 'record' });
    actor.send({ type: 'END' });
    expect(actor.getSnapshot().value).toBe('processing');
    vi.advanceTimersByTime(3500);
    expect(actor.getSnapshot().context.progress).toBe(50);
    vi.advanceTimersByTime(3500);
    expect(actor.getSnapshot().value).toBe('ready');
  });

  it('uploads go straight to processing through the host processor', () => {
    const stop = vi.fn<() => void>();
    const processor: ProcessMeeting = ({ onProgress, method }) => {
      expect(method).toBe('upload');
      onProgress(40);
      return stop;
    };
    const actor = createActor(createCaptureMachine(processor)).start();
    actor.send({ type: 'START', title: 'Call', method: 'upload' });
    expect(actor.getSnapshot().context.progress).toBe(40);
    actor.stop();
    expect(stop).toHaveBeenCalled();
  });
});
