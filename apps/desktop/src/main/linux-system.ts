// What Linux says about the machine, read from /proc and /sys, for the checks before a transcription
// and for the line that goes into the error when its process dies. Every read is allowed to fail:
// a missing file means "the system does not say", never an error.

import { readFileSync } from 'node:fs';
import {
  availableMemoryBytes,
  type MemoryLimits,
  memorySummary,
  missingCpuFlags,
} from '@evidra/stt';

const read = (path: string): string | undefined => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
};

/**
 * The tightest memory limit of the cgroups (v2) this process sits in, as what a limit leaves: its
 * `memory.max` and what is in use that the kernel cannot reclaim (`anon` of memory.stat: page cache
 * counts in `memory.current` but is given up before anything is killed).
 */
function cgroupLimits(): Pick<MemoryLimits, 'cgroupMax' | 'cgroupCurrent'> {
  const own = read('/proc/self/cgroup')
    ?.split('\n')
    .find((line) => line.startsWith('0::'))
    ?.slice(3)
    .trim();
  if (own === undefined) return {};
  const names = own.split('/').filter(Boolean);
  let tightest: { max: number; used: number } | undefined;
  for (let depth = names.length; depth >= 0; depth--) {
    const dir = `/sys/fs/cgroup/${names.slice(0, depth).join('/')}`;
    const max = Number(read(`${dir}/memory.max`));
    const anon = read(`${dir}/memory.stat`)?.match(/^anon (\d+)/m)?.[1];
    const used = Number(anon ?? read(`${dir}/memory.current`));
    if (
      Number.isFinite(max) &&
      Number.isFinite(used) &&
      (!tightest || max - used < tightest.max - tightest.used)
    ) {
      tightest = { max, used };
    }
  }
  return tightest ? { cgroupMax: String(tightest.max), cgroupCurrent: String(tightest.used) } : {};
}

const memoryLimits = (): MemoryLimits => ({
  overcommit: read('/proc/sys/vm/overcommit_memory'),
  ...cgroupLimits(),
});

/** The instruction sets the addon is built for that this CPU does not list (none: it has them all, or the kernel does not say). */
export function linuxMissingCpuFlags(): string[] {
  if (process.platform !== 'linux') return [];
  const cpuinfo = read('/proc/cpuinfo');
  return (cpuinfo && missingCpuFlags(cpuinfo)) || [];
}

/** Memory a new allocation can still get; undefined off Linux or when the kernel does not say. */
export function linuxAvailableMemory(): number | undefined {
  if (process.platform !== 'linux') return undefined;
  const meminfo = read('/proc/meminfo');
  return meminfo === undefined ? undefined : availableMemoryBytes(meminfo, memoryLimits());
}

/** One line of what the machine has: empty off Linux or when the kernel does not say. */
export function linuxMemorySummary(): string {
  if (process.platform !== 'linux') return '';
  const meminfo = read('/proc/meminfo');
  return meminfo === undefined ? '' : memorySummary(meminfo, memoryLimits());
}
