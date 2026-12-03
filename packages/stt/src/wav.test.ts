import { describe, expect, it } from 'vitest';
import { decodeWav, encodeWav, WavFormatError } from './wav';
import { decodeThreads } from './models';

/** A float32 stereo WAV with an 18-byte fmt and a fact chunk, so data is not at byte 44. */
function floatStereoWav(left: number[], right: number[]) {
  const frames = left.length;
  const chunks: [string, Uint8Array][] = [];
  const fmt = new DataView(new ArrayBuffer(18));
  fmt.setUint16(0, 3, true);
  fmt.setUint16(2, 2, true);
  fmt.setUint32(4, 48_000, true);
  fmt.setUint32(8, 48_000 * 8, true);
  fmt.setUint16(12, 8, true);
  fmt.setUint16(14, 32, true);
  chunks.push(['fmt ', new Uint8Array(fmt.buffer)]);
  const fact = new DataView(new ArrayBuffer(4));
  fact.setUint32(0, frames, true);
  chunks.push(['fact', new Uint8Array(fact.buffer)]);
  const data = new DataView(new ArrayBuffer(frames * 8));
  for (let i = 0; i < frames; i++) {
    data.setFloat32(i * 8, left[i]!, true);
    data.setFloat32(i * 8 + 4, right[i]!, true);
  }
  chunks.push(['data', new Uint8Array(data.buffer)]);

  const size = 4 + chunks.reduce((n, [, b]) => n + 8 + b.length, 0);
  const out = new Uint8Array(8 + size);
  const view = new DataView(out.buffer);
  const tag = (at: number, s: string) => [...s].forEach((c, i) => (out[at + i] = c.charCodeAt(0)));
  tag(0, 'RIFF');
  view.setUint32(4, size, true);
  tag(8, 'WAVE');
  let at = 12;
  for (const [id, body] of chunks) {
    tag(at, id);
    view.setUint32(at + 4, body.length, true);
    out.set(body, at + 8);
    at += 8 + body.length;
  }
  return out;
}

describe('decodeWav', () => {
  it('walks the chunk list and downmixes stereo by averaging', () => {
    const wav = floatStereoWav([0.5, -1, 0], [0.1, -1, 1]);
    const { sampleRate, samples } = decodeWav(wav);
    expect(sampleRate).toBe(48_000);
    expect([...samples].map((s) => +s.toFixed(4))).toEqual([0.3, -1, 0.5]);
  });

  it('round-trips 16 kHz mono PCM16', () => {
    const input = new Float32Array([0, 0.25, -0.5, 0.999]);
    const { sampleRate, samples } = decodeWav(encodeWav(input));
    expect(sampleRate).toBe(16_000);
    samples.forEach((s, i) => expect(s).toBeCloseTo(input[i]!, 3));
  });

  it('rejects files that are not WAV', () => {
    expect(() => decodeWav(new Uint8Array(64))).toThrow(WavFormatError);
  });
});

describe('decodeThreads', () => {
  it('uses one thread per physical core, as measured', () => {
    expect(decodeThreads(12)).toBe(6); // i5-10400: 6 cores, 12 threads
    expect(decodeThreads(4)).toBe(4);
    expect(decodeThreads(32)).toBe(8);
  });
});
