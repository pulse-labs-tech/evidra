import { describe, expect, it } from 'vitest';
import { availableMemoryBytes, ENGINE_MEMORY_BYTES, gigabytes, memoryNeeded } from './memory';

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

describe('memoryNeeded', () => {
  it('is the engine plus the recording twice', () => {
    expect(memoryNeeded(0)).toBe(ENGINE_MEMORY_BYTES);
    expect(memoryNeeded(3600) - ENGINE_MEMORY_BYTES).toBe(2 * 16_000 * 4 * 3600);
  });
  it('is written in gigabytes', () => {
    expect(gigabytes(1.94 * 1024 ** 3)).toBe('1.9 GB');
  });
});
