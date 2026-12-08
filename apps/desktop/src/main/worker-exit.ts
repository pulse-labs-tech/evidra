// Why the transcription process ended without finishing its job, from the exit code Electron
// reports. A native crash leaves no JavaScript error, so the code (and the last thing the
// process wrote to stderr) is all there is to go on: name it, and tell a CPU that cannot run the
// addon or a process the system killed for memory from a real bug.

import { TranscribeError } from './transcribe-error';

/** Windows STATUS_ILLEGAL_INSTRUCTION: the addon uses instructions this CPU does not have. */
const WINDOWS_ILLEGAL_INSTRUCTION = 0xc000001d;

/** Windows STATUS_BREAKPOINT: Chromium's way to stop on purpose, as on POSIX (SIGTRAP below). */
const WINDOWS_BREAKPOINT = 0x80000003;

/** The signals that end a process abnormally on Linux and macOS, by number. */
const SIGNALS: Readonly<Record<number, string>> = {
  4: 'SIGILL',
  5: 'SIGTRAP',
  6: 'SIGABRT',
  7: 'SIGBUS',
  8: 'SIGFPE',
  9: 'SIGKILL',
  11: 'SIGSEGV',
};

/**
 * The signal a POSIX exit code stands for, if any. Depending on the layer that reported it the
 * code is the signal number (11), the shell's 128 + number (139) or a wait status with the
 * core-dump bit (139 as well); the low seven bits are the signal in all three. The six signals
 * above are not exit codes of a Node process, so a plain exit is not mistaken for one.
 */
export function signalOf(code: number): string | undefined {
  return code > 0 ? SIGNALS[code & 0x7f] : undefined;
}

/** The last thing the process said, one line, short enough for a sentence. */
function lastLine(stderr: string) {
  const line = stderr.trim().split('\n').at(-1)?.trim() ?? '';
  return line.length > 160 ? `${line.slice(0, 157)}…` : line;
}

/**
 * `context` is what the caller knows about the moment (where the job had got to, what the system
 * had free); it goes on the end of the technical detail of a crash, which is all a report from a
 * machine we cannot look at will have.
 */
export function workerExitError(
  code: number,
  platform: NodeJS.Platform,
  stderr = '',
  context = '',
): TranscribeError {
  const trail = (detail: string) => (context ? `${detail}; ${context}` : detail);
  if (platform === 'win32') {
    const hex = `0x${(code >>> 0).toString(16)}`;
    if (code >>> 0 === WINDOWS_ILLEGAL_INSTRUCTION) {
      return new TranscribeError('cpu-unsupported', `illegal instruction (${hex})`);
    }
    return code >>> 0 === WINDOWS_BREAKPOINT
      ? new TranscribeError('out-of-memory', trail(`breakpoint (${hex})`))
      : new TranscribeError('crashed', trail(`exit code ${hex}`));
  }
  const signal = signalOf(code);
  if (signal === 'SIGILL') {
    return new TranscribeError('cpu-unsupported', `illegal instruction (exit code ${code})`);
  }
  // Nothing in Evidra kills the process while a job runs, so SIGKILL is the system's out-of-memory
  // killer. SIGTRAP (133) is Chromium's own: its allocator stops the process on purpose when an
  // allocation fails, and the model and the recording together need about 2 GB (memory.ts).
  if (signal === 'SIGKILL' || signal === 'SIGTRAP') {
    return new TranscribeError('out-of-memory', trail(`${signal}, exit code ${code}`));
  }
  const said = lastLine(stderr);
  const what = signal ? `${signal}, exit code ${code}` : `exit code ${code}`;
  return new TranscribeError('crashed', trail(said ? `${what}: ${said}` : what));
}
