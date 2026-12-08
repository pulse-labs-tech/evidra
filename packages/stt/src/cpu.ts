// The whisper.cpp addon is built for one x64 level (native/CMakeLists.txt): SSE4.2, AVX, AVX2,
// FMA, F16C and BMI2, all of them compiled in (ggml turns each on with GGML_NATIVE off). A CPU
// without any one of them kills the process with an illegal-instruction signal and says nothing
// useful, so Linux is checked up front. Virtual machines are the usual cause: they often hide
// some of these from the guest, and hiding only FMA, F16C or BMI2 leaves AVX2 looking fine.

/** The /proc/cpuinfo flag of every instruction set the addon is compiled for. */
export const REQUIRED_CPU_FLAGS = ['sse4_2', 'avx', 'avx2', 'fma', 'f16c', 'bmi2'] as const;

/**
 * The required flags the `flags` line of a Linux /proc/cpuinfo does not list (empty: all there).
 * `undefined` when the text has no flags line (unreadable, another kernel or architecture): the
 * caller does not block on what it cannot see.
 */
export function missingCpuFlags(cpuinfo: string): string[] | undefined {
  const line = cpuinfo.match(/^flags\s*:(.*)$/m);
  if (!line) return undefined;
  const flags = new Set(line[1]!.trim().split(/\s+/));
  return REQUIRED_CPU_FLAGS.filter((flag) => !flags.has(flag));
}
