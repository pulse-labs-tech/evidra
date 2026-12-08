// The whisper.cpp addon is built for AVX2 CPUs (native/CMakeLists.txt). On a CPU without it the
// process dies with an illegal-instruction signal and says nothing useful, so Linux is checked
// up front. Virtual machines are the usual cause: they often hide AVX2 from the guest.

/**
 * Whether the `flags` line of a Linux /proc/cpuinfo lists avx2. `undefined` when the text has no
 * flags line (unreadable, another kernel): the caller does not block on what it cannot see.
 */
export function cpuInfoHasAvx2(cpuinfo: string): boolean | undefined {
  const flags = cpuinfo.match(/^flags\s*:(.*)$/m);
  return flags ? /\bavx2\b/.test(flags[1]!) : undefined;
}
