import { describe, expect, it } from 'vitest';
import { signalOf, workerExitError } from './worker-exit';

describe('signalOf', () => {
  it('reads the signal from a number, a shell status or a core-dump wait status', () => {
    expect(signalOf(11)).toBe('SIGSEGV');
    expect(signalOf(139)).toBe('SIGSEGV'); // 128 + 11, and 11 with the core-dump bit
    expect(signalOf(132)).toBe('SIGILL');
    expect(signalOf(134)).toBe('SIGABRT');
  });
  it('does not take an ordinary exit for a signal', () => {
    expect(signalOf(0)).toBeUndefined();
    expect(signalOf(1)).toBeUndefined();
    expect(signalOf(256)).toBeUndefined();
  });
});

describe('workerExitError', () => {
  it('names an illegal instruction as a CPU that cannot run the engine (Windows and POSIX)', () => {
    expect(workerExitError(0xc000001d, 'win32')).toMatchObject({
      code: 'cpu-unsupported',
      detail: 'illegal instruction (0xc000001d)',
    });
    // Electron may report the Windows status as a signed integer
    expect(workerExitError(0xc000001d | 0, 'win32')).toMatchObject({ code: 'cpu-unsupported' });
    expect(workerExitError(132, 'linux')).toMatchObject({ code: 'cpu-unsupported' });
    expect(workerExitError(4, 'linux')).toMatchObject({ code: 'cpu-unsupported' });
  });

  it("calls a SIGKILL or Chromium's deliberate SIGTRAP (133) a memory failure", () => {
    expect(workerExitError(137, 'linux')).toMatchObject({ code: 'out-of-memory' });
    expect(workerExitError(9, 'darwin')).toMatchObject({ code: 'out-of-memory' });
    expect(workerExitError(133, 'linux')).toMatchObject({
      code: 'out-of-memory',
      detail: 'SIGTRAP, exit code 133',
    });
    expect(workerExitError(0x80000003 | 0, 'win32')).toMatchObject({ code: 'out-of-memory' });
  });

  it('keeps the signal, the exit code and the last line of stderr for any other crash', () => {
    expect(workerExitError(139, 'linux')).toMatchObject({
      code: 'crashed',
      detail: 'SIGSEGV, exit code 139',
    });
    expect(
      workerExitError(134, 'linux', 'loading\nGGML_ASSERT(ne0 % 32 == 0) failed\n'),
    ).toMatchObject({
      code: 'crashed',
      detail: 'SIGABRT, exit code 134: GGML_ASSERT(ne0 % 32 == 0) failed',
    });
    expect(workerExitError(1, 'linux')).toMatchObject({ code: 'crashed', detail: 'exit code 1' });
    expect(workerExitError(0xc0000005 | 0, 'win32')).toMatchObject({
      code: 'crashed',
      detail: 'exit code 0xc0000005',
    });
  });

  it('cuts a long last line', () => {
    const error = workerExitError(134, 'linux', `x${'y'.repeat(400)}`);
    expect(error.detail.length).toBeLessThan(200);
    expect(error.detail.endsWith('…')).toBe(true);
  });
});

describe('workerExitError, with where the job had got to', () => {
  const context = 'while transcribing, 40% done; memory: 1.1 GB available of 3.8 GB, swap 0.0 GB';

  it('puts it after the signal, for a crash and for the out-of-memory cases', () => {
    expect(workerExitError(133, 'linux', '', context).detail).toBe(
      `SIGTRAP, exit code 133; ${context}`,
    );
    expect(workerExitError(139, 'linux', 'boom', context).detail).toBe(
      `SIGSEGV, exit code 139: boom; ${context}`,
    );
    expect(workerExitError(0x80000003, 'win32', '', 'while loading the model').detail).toBe(
      'breakpoint (0x80000003); while loading the model',
    );
  });

  it('leaves a processor that cannot run the addon with just that', () => {
    expect(workerExitError(132, 'linux', '', context).detail).toBe(
      'illegal instruction (exit code 132)',
    );
  });
});
