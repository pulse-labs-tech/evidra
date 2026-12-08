import { describe, expect, it } from 'vitest';
import { cpuInfoHasAvx2 } from './cpu';

const info = (flags: string) =>
  `processor\t: 0\nmodel name\t: x\nflags\t\t: ${flags}\nbogomips\t: 1\n`;

describe('cpuInfoHasAvx2', () => {
  it('finds avx2 among the flags', () => {
    expect(cpuInfoHasAvx2(info('fpu sse4_2 avx avx2 bmi2'))).toBe(true);
  });
  it('is false when the CPU lists flags without it (avx512 and avx are not avx2)', () => {
    expect(cpuInfoHasAvx2(info('fpu sse4_2 avx'))).toBe(false);
    expect(cpuInfoHasAvx2(info('fpu avx2_like avx512f'))).toBe(false);
  });
  it('does not guess when there is no flags line', () => {
    expect(cpuInfoHasAvx2('')).toBeUndefined();
    expect(cpuInfoHasAvx2('processor : 0\nFeatures : fp asimd\n')).toBeUndefined();
  });
});
