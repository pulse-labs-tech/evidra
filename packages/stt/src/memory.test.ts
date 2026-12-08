import { describe, expect, it } from 'vitest';
import {
  availableMemoryBytes,
  ENGINE_MEMORY_BYTES,
  gigabytes,
  memoryNeeded,
  memorySummary,
} from './memory';

const meminfo = (lines: string) =>
  `MemTotal:        4015000 kB\nMemFree:          200000 kB\n${lines}`;

describe('availableMemoryBytes', () => {
  it('is MemAvailable plus free swap', () => {
    expect(
      availableMemoryBytes(meminfo('MemAvailable:    1000 kB\nSwapFree:        500 kB\n')),
    ).toBe(1500 * 1024);
  });
  it('works without swap lines', () => {
    expect(availableMemoryBytes(meminfo('MemAvailable:    1000 kB\n'))).toBe(1000 * 1024);
  });
  it('does not guess when the kernel does not say', () => {
    expect(availableMemoryBytes('')).toBeUndefined();
    expect(availableMemoryBytes('MemTotal: 1 kB\nMemFree: 1 kB\n')).toBeUndefined();
  });
});

describe('availableMemoryBytes, with the limits RAM does not show', () => {
  const roomy = meminfo(
    'MemAvailable: 3000000 kB\nSwapFree: 0 kB\nCommitLimit: 2000000 kB\nCommitted_AS: 1800000 kB\n',
  );

  it('ignores the commit limit unless the kernel is strict about it', () => {
    expect(availableMemoryBytes(roomy)).toBe(3000000 * 1024);
    expect(availableMemoryBytes(roomy, { overcommit: '0\n' })).toBe(3000000 * 1024);
  });

  it('stops at the commit limit in strict overcommit mode, where allocations fail with RAM free', () => {
    expect(availableMemoryBytes(roomy, { overcommit: '2\n' })).toBe(200000 * 1024);
  });

  it('stops at what a cgroup limit leaves, and ignores "max" (no limit)', () => {
    const limits = { cgroupMax: String(2 * 1024 ** 3), cgroupCurrent: String(1.5 * 1024 ** 3) };
    expect(availableMemoryBytes(roomy, limits)).toBe(0.5 * 1024 ** 3);
    expect(availableMemoryBytes(roomy, { cgroupMax: 'max\n', cgroupCurrent: '123' })).toBe(
      3000000 * 1024,
    );
  });
});

describe('memorySummary', () => {
  it('says what is there, in one line', () => {
    const text = 'MemTotal: 4194304 kB\nMemAvailable: 1048576 kB\nSwapTotal: 2097152 kB\n';
    expect(memorySummary(text)).toBe('1.0 GB available of 4.0 GB, swap 2.0 GB');
  });

  it('names the limit that applies', () => {
    const text = meminfo(
      'MemAvailable: 3000000 kB\nCommitLimit: 2000000 kB\nCommitted_AS: 1800000 kB\n',
    );
    expect(memorySummary(text, { overcommit: '2' })).toContain(
      'strict overcommit, 0.2 GB under the commit limit',
    );
    expect(memorySummary(text, { cgroupMax: String(3 * 1024 ** 3), cgroupCurrent: '0' })).toContain(
      '3.0 GB under the cgroup limit',
    );
  });

  it('is empty when the system does not say', () => {
    expect(memorySummary('')).toBe('');
  });
});

describe('memoryNeeded', () => {
  it('is the engine plus the recording twice', () => {
    expect(memoryNeeded(0)).toBe(ENGINE_MEMORY_BYTES);
    expect(memoryNeeded(3600) - ENGINE_MEMORY_BYTES).toBe(2 * 16_000 * 4 * 3600);
  });
  it('is written in gigabytes', () => {
    expect(gigabytes(1.94 * 1024 ** 3)).toBe('1.9 GB');
  });
});
