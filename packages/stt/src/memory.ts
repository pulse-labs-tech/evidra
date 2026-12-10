// The engine budget is 1.6 GB of memory (large-v3 q5_0 and its buffers peaked at 1550 MB resident on
// the reference run; the turbo-vi model that replaced it peaked at 814 MB on 2-minute clips, and a long
// recording was not measured, so the budget stays) plus the recording itself, which it holds as 16 kHz float32 and
// copies once while preparing it. On Linux a utility process that cannot get that memory does not
// fail with an error: Chromium's allocator crashes it on purpose (SIGTRAP, exit code 133), after
// which the user sees only that it "stopped unexpectedly". Linux says how much is free, so we ask
// first.

const GIB = 1024 ** 3;
/** The speech model with its context and compute buffers, plus the app's own headroom. */
export const ENGINE_MEMORY_BYTES = 1.6 * GIB;
/** 16 kHz, 4 bytes a sample */
const PCM_BYTES_PER_SECOND = 16_000 * 4;

/** What a job of this length needs: the engine, and the recording held twice (read, then prepared). */
export const memoryNeeded = (audioSeconds: number) =>
  ENGINE_MEMORY_BYTES + 2 * PCM_BYTES_PER_SECOND * Math.max(0, audioSeconds);

/** Limits other than RAM that make an allocation fail; each is the text of a file the kernel exposes. */
export type MemoryLimits = {
  /** /proc/sys/vm/overcommit_memory: "2" is strict, the kernel refuses what it cannot back at CommitLimit */
  overcommit?: string;
  /** cgroup v2 memory.max of the process ("max" when unlimited) and memory.current: a service or container limit */
  cgroupMax?: string;
  cgroupCurrent?: string;
};

const kilobytes = (meminfo: string, name: string) => {
  const line = meminfo.split('\n').find((l) => l.startsWith(`${name}:`));
  const value = line?.match(/(\d+)\s*kB/)?.[1];
  return value === undefined ? undefined : Number(value) * 1024;
};

/** What is left under a cgroup's limit, when it has one. */
const underCgroupLimit = ({ cgroupMax, cgroupCurrent }: MemoryLimits) => {
  const max = Number(cgroupMax);
  const used = Number(cgroupCurrent);
  return Number.isFinite(max) && max > 0 && Number.isFinite(used)
    ? Math.max(0, max - used)
    : undefined;
};

/** What is left under the kernel's commit limit, in strict overcommit mode only. */
const underCommitLimit = (meminfo: string, { overcommit }: MemoryLimits) => {
  if (overcommit?.trim() !== '2') return undefined;
  const limit = kilobytes(meminfo, 'CommitLimit');
  const committed = kilobytes(meminfo, 'Committed_AS');
  return limit === undefined || committed === undefined
    ? undefined
    : Math.max(0, limit - committed);
};

/**
 * Memory a new allocation can still get, from Linux's /proc/meminfo: what is available without
 * swapping (`MemAvailable`, counts reclaimable cache) plus free swap, and no more than the commit
 * limit (strict overcommit) or a cgroup limit leaves. `undefined` when the text has no `MemAvailable`
 * line (not Linux, an old kernel): the caller does not block on what it cannot see.
 */
export function availableMemoryBytes(
  meminfo: string,
  limits: MemoryLimits = {},
): number | undefined {
  const available = kilobytes(meminfo, 'MemAvailable');
  if (available === undefined) return undefined;
  return Math.min(
    available + (kilobytes(meminfo, 'SwapFree') ?? 0),
    underCommitLimit(meminfo, limits) ?? Infinity,
    underCgroupLimit(limits) ?? Infinity,
  );
}

/**
 * One line of what the system has, for the error of a process that died: the report of someone whose
 * machine we cannot look at says whether it was memory (and which limit) without a second round of questions.
 */
export function memorySummary(meminfo: string, limits: MemoryLimits = {}): string {
  const total = kilobytes(meminfo, 'MemTotal');
  const available = kilobytes(meminfo, 'MemAvailable');
  const swap = kilobytes(meminfo, 'SwapTotal');
  if (total === undefined) return '';
  const parts = [
    `${available === undefined ? '?' : gigabytes(available)} available of ${gigabytes(total)}`,
    `swap ${gigabytes(swap ?? 0)}`,
  ];
  const commit = underCommitLimit(meminfo, limits);
  if (commit !== undefined)
    parts.push(`strict overcommit, ${gigabytes(commit)} under the commit limit`);
  const cgroup = underCgroupLimit(limits);
  if (cgroup !== undefined) parts.push(`${gigabytes(cgroup)} under the cgroup limit`);
  return parts.join(', ');
}

/** "1.9 GB", for the line that tells the user how much was needed and how much was there. */
export const gigabytes = (bytes: number) => `${(bytes / GIB).toFixed(1)} GB`;
