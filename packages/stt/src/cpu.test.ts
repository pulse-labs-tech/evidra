import { describe, expect, it } from 'vitest';
import { missingCpuFlags } from './cpu';

const info = (flags: string) =>
  `processor\t: 0\nmodel name\t: x\nflags\t\t: ${flags}\nbogomips\t: 1\n`;

describe('missingCpuFlags', () => {
  it('is empty when every instruction set the addon is built for is listed', () => {
    expect(missingCpuFlags(info('fpu sse4_2 avx avx2 fma f16c bmi2 avx512f'))).toEqual([]);
  });
  it('names what is missing, also when AVX2 itself is there (a VM can hide only FMA or BMI2)', () => {
    expect(missingCpuFlags(info('fpu sse4_2 avx avx2 f16c'))).toEqual(['fma', 'bmi2']);
    expect(missingCpuFlags(info('fpu sse4_2 avx'))).toEqual(['avx2', 'fma', 'f16c', 'bmi2']);
  });
  it('matches whole flags only (avx2_like and avx512f are not avx2)', () => {
    expect(missingCpuFlags(info('fpu sse4_2 avx avx2_like avx512f fma f16c bmi2'))).toEqual([
      'avx2',
    ]);
  });
  it('does not guess when there is no flags line', () => {
    expect(missingCpuFlags('')).toBeUndefined();
    expect(missingCpuFlags('processor : 0\nFeatures : fp asimd\n')).toBeUndefined();
  });
});
