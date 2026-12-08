import { describe, expect, it } from 'vitest';
import { applyShelf, medianRms, normalise, prepareAudio, shelfGainDb } from './audio-filter';

const RATE = 16_000;

const sine = (hz: number, seconds: number, amplitude = 0.1): Float32Array => {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < out.length; i++) out[i] = amplitude * Math.sin((2 * Math.PI * hz * i) / RATE);
  return out;
};

const rms = (x: Float32Array, from = 0, to = x.length): number => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += x[i]! * x[i]!;
  return Math.sqrt(sum / (to - from));
};

const db = (ratio: number): number => 20 * Math.log10(ratio);

describe('shelfGainDb', () => {
  it('is flat below 1 kHz, +12 dB from 2 kHz, linear in dB between', () => {
    expect(shelfGainDb(300)).toBe(0);
    expect(shelfGainDb(1000)).toBe(0);
    expect(shelfGainDb(1500)).toBeCloseTo(6, 10);
    expect(shelfGainDb(2000)).toBe(12);
    expect(shelfGainDb(6000)).toBe(12);
  });
});

describe('applyShelf', () => {
  // longer than several blocks, so the overlap-save seams are inside the measured part
  const seconds = 20;
  const measured = (hz: number): { gainDb: number; phaseError: number } => {
    const input = sine(hz, seconds);
    const output = Float32Array.from(input);
    applyShelf(output);
    const from = RATE; // skip the first and last second (edges of the signal)
    const to = input.length - RATE;
    // zero phase: the output stays in phase with the input (correlation ≈ gain·energy)
    let dot = 0;
    for (let i = from; i < to; i++) dot += input[i]! * output[i]!;
    const gain = rms(output, from, to) / rms(input, from, to);
    const phaseError = Math.abs(dot / ((to - from) * rms(input, from, to) ** 2) - gain);
    return { gainDb: db(gain), phaseError };
  };

  it('leaves speech fundamentals alone', () => {
    expect(measured(300).gainDb).toBeCloseTo(0, 1);
    expect(measured(800).gainDb).toBeCloseTo(0, 1);
  });

  it('lifts the consonant band by the shelf response', () => {
    expect(measured(1500).gainDb).toBeCloseTo(6, 1);
    expect(measured(3000).gainDb).toBeCloseTo(12, 1);
    expect(measured(6000).gainDb).toBeCloseTo(12, 1);
  });

  it('keeps the phase, so timestamps do not move', () => {
    for (const hz of [500, 1500, 4000]) expect(measured(hz).phaseError).toBeLessThan(0.02);
  });

  it('matches a one-shot transform across block seams', () => {
    // the same signal in one block and spread over several must agree sample for sample
    const long = sine(1700, 12, 0.2);
    const whole = Float32Array.from(long);
    applyShelf(whole);
    // reference: a short clip (one block) of the same prefix, measured away from its edges
    const prefix = Float32Array.from(long.subarray(0, 60_000));
    applyShelf(prefix);
    for (let i = 4_000; i < 56_000; i += 997) expect(whole[i]!).toBeCloseTo(prefix[i]!, 4);
  });

  it('copes with empty and very short input', () => {
    expect(() => applyShelf(new Float32Array(0))).not.toThrow();
    const tiny = sine(3000, 0.01);
    expect(() => applyShelf(tiny)).not.toThrow();
    expect(tiny.every(Number.isFinite)).toBe(true);
  });
});

describe('normalise', () => {
  it('brings the median per-second RMS to -16 dBFS', () => {
    // a quiet voice with two loud outbursts: the median, not the mean, sets the gain
    const x = sine(440, 20, 0.02);
    for (let i = 3 * RATE; i < 5 * RATE; i++) x[i] = 0.9 * Math.sin((2 * Math.PI * 440 * i) / RATE);
    const before = medianRms(x);
    expect(db(before)).toBeCloseTo(db(0.02 / Math.SQRT2), 1);
    const { medianDbfs } = normalise(x);
    expect(medianDbfs).toBeCloseTo(db(before), 5);
    expect(db(medianRms(x))).toBeGreaterThan(-17.5);
    expect(db(medianRms(x))).toBeLessThan(-14.5);
  });

  it('never exceeds -1 dBFS, however hot the peaks', () => {
    const x = sine(440, 10, 0.01);
    for (let i = 0; i < 400; i++) x[i] = 1;
    normalise(x);
    let peak = 0;
    for (const v of x) peak = Math.max(peak, Math.abs(v));
    expect(peak).toBeLessThanOrEqual(10 ** (-1 / 20) + 1e-9);
  });

  it('leaves digital silence alone instead of dividing by zero', () => {
    const x = new Float32Array(5 * RATE);
    const { gain } = normalise(x);
    expect(gain).toBe(1);
    expect(x.every((v) => v === 0)).toBe(true);
  });

  it('handles a clip shorter than a second', () => {
    const x = sine(440, 0.4, 0.05);
    normalise(x);
    expect(x.every(Number.isFinite)).toBe(true);
    expect(db(rms(x))).toBeGreaterThan(-18);
  });
});

describe('prepareAudio', () => {
  it('runs the shelf then the normalisation', () => {
    const x = sine(3000, 5, 0.01);
    const { medianDbfs } = prepareAudio(x);
    // 3 kHz is +12 dB after the shelf, and that is what the loudness is measured on
    expect(medianDbfs).toBeCloseTo(db(0.01 / Math.SQRT2) + 12, 0);
  });
});
