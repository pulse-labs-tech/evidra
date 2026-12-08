// The engine needs about 1.6 GB of memory (Whisper large-v3 q5_0 and its buffers: 1550 MB peak
// resident on the reference run) plus the recording itself, which it holds as 16 kHz float32 and
// copies once while preparing it. On Linux a utility process that cannot get that memory does not
// fail with an error: Chromium's allocator crashes it on purpose (SIGTRAP, exit code 133), after
// which the user sees only that it "stopped unexpectedly". Linux says how much is free, so we ask
// first.

const GIB = 1024 ** 3;
/** Whisper large-v3 q5_0 with its context and compute buffers, plus the app's own headroom. */
export const ENGINE_MEMORY_BYTES = 1.6 * GIB;
/** 16 kHz, 4 bytes a sample */
const PCM_BYTES_PER_SECOND = 16_000 * 4;

/** What a job of this length needs: the engine, and the recording held twice (read, then prepared). */
export const memoryNeeded = (audioSeconds: number) =>
  ENGINE_MEMORY_BYTES + 2 * PCM_BYTES_PER_SECOND * Math.max(0, audioSeconds);

/**
 * Memory a new allocation can still get, from Linux's /proc/meminfo: what is available without
 * swapping (`MemAvailable`, counts reclaimable cache) plus free swap. `undefined` when the text has
 * no `MemAvailable` line (not Linux, an old kernel): the caller does not block on what it cannot see.
 */
export function availableMemoryBytes(meminfo: string): number | undefined {
  const kb = (name: string) => {
    const line = meminfo.split('\n').find((l) => l.startsWith(`${name}:`));
    const value = line?.match(/(\d+)\s*kB/)?.[1];
    return value === undefined ? undefined : Number(value) * 1024;
  };
  const available = kb('MemAvailable');
  return available === undefined ? undefined : available + (kb('SwapFree') ?? 0);
}

/** "1.9 GB", for the line that tells the user how much was needed and how much was there. */
export const gigabytes = (bytes: number) => `${(bytes / GIB).toFixed(1)} GB`;
