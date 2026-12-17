import { describe, expect, it } from 'vitest';
import { planChunks, speechShare, VAD_FRAME, vadSuspects } from './chunks';

const FRAME = VAD_FRAME / 16_000; // 0.032 s

/** Probabilities for `seconds` of audio, `p` inside the given spans and `rest` elsewhere. */
function probs(seconds: number, spans: [number, number, number][], rest = 0.02) {
  const out = new Float32Array(Math.ceil(seconds / FRAME)).fill(rest);
  for (const [from, to, p] of spans)
    for (let i = Math.floor(from / FRAME); i < Math.min(out.length, Math.ceil(to / FRAME)); i++)
      out[i] = p;
  return out;
}

const covered = (chunks: { start: number; end: number }[], t: number) =>
  chunks.some((c) => c.start <= t && t <= c.end);

describe('planChunks', () => {
  it('silence everywhere: nothing to decode', () => {
    expect(planChunks(probs(60, []), 60)).toEqual({ chunks: [], skipped: [{ start: 0, end: 60 }] });
  });

  it('every chunk is within whisper’s window and every speech frame is covered', () => {
    const p = probs(300, [
      [3, 40, 0.9],
      [41, 90, 0.8],
      [130, 131, 0.6], // a lone "ừ"
      [200, 290, 0.9],
    ]);
    const { chunks } = planChunks(p, 300);
    for (const c of chunks) expect(c.end - c.start).toBeLessThanOrEqual(28 + 1e-9);
    const uncovered = [...p.keys()].filter((i) => p[i]! >= 0.35 && !covered(chunks, i * FRAME));
    expect(uncovered).toEqual([]);
  });

  it('chunks follow each other in order and never overlap', () => {
    const { chunks } = planChunks(probs(200, [[0, 200, 0.9]]), 200);
    for (let i = 1; i < chunks.length; i++)
      expect(chunks[i]!.start).toBeGreaterThanOrEqual(chunks[i - 1]!.end);
    // continuous speech: nothing left out
    expect(chunks[0]!.start).toBe(0);
    expect(chunks.at(-1)!.end).toBe(200);
    for (let i = 1; i < chunks.length; i++) expect(chunks[i]!.start).toBe(chunks[i - 1]!.end);
  });

  it('cuts a long stretch in its quietest place', () => {
    const { chunks } = planChunks(
      probs(50, [
        [0, 20, 0.9],
        [20, 21, 0.1],
        [21, 50, 0.9],
      ]),
      50,
    );
    expect(chunks[0]!.end).toBeGreaterThan(20);
    expect(chunks[0]!.end).toBeLessThan(21);
  });

  it('leaves out only long pauses that are surely silent', () => {
    const p = probs(100, [
      [0, 10, 0.9],
      // 10–40 silent: left out
      [40, 50, 0.9],
      // 50–51.2 short pause: kept
      [51.2, 60, 0.9],
      // 60–90 quiet but a murmur at 0.25 inside: kept
      [75, 75.5, 0.25],
      [90, 100, 0.9],
    ]);
    const { chunks, skipped } = planChunks(p, 100);
    expect(skipped.some((s) => s.start > 10 && s.end < 40 && s.end - s.start > 25)).toBe(true);
    expect(covered(chunks, 50.5)).toBe(true);
    expect(covered(chunks, 75.2)).toBe(true);
    expect(skipped.every((s) => s.end <= 75 || s.start >= 75.5)).toBe(true);
  });

  it('a quiet word above the threshold but under Silero’s 0.5 is kept', () => {
    const { chunks } = planChunks(probs(60, [[30, 30.6, 0.4]]), 60);
    expect(covered(chunks, 30.3)).toBe(true);
  });

  it('pads speech, so the first syllable is not cut', () => {
    const { chunks } = planChunks(probs(60, [[30, 32, 0.9]]), 60);
    expect(chunks[0]!.start).toBeLessThanOrEqual(30 - 0.4 + 1e-6);
    expect(chunks[0]!.end).toBeGreaterThanOrEqual(32 + 0.4 - 1e-6);
  });

  it('neighbouring short stretches share one chunk', () => {
    const { chunks } = planChunks(
      probs(60, [
        [5, 6, 0.9],
        [12, 13, 0.9],
        [20, 21, 0.9],
      ]),
      60,
    );
    expect(chunks).toHaveLength(1);
  });

  it('a lone short word gets room to be decoded', () => {
    const { chunks } = planChunks(probs(60, [[30, 30.2, 0.9]]), 60);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]!.end - chunks[0]!.start).toBeGreaterThanOrEqual(2 - 1e-9);
    expect(covered(chunks, 30.1)).toBe(true);
  });
});

describe('vadSuspects', () => {
  const p = probs(60, [[0, 20, 0.9]]); // speech 0–20, silence after
  const share = speechShare(p);

  it('speechShare is the share of frames heard as speech', () => {
    expect(share(0, 10)).toBeCloseTo(1);
    expect(share(30, 40)).toBe(0);
    expect(share(15, 25)).toBeCloseTo(0.5, 1);
  });

  it('a line written over silence is heard again', () => {
    const lines = [
      { start: 0, end: 10, text: 'một hai ba bốn năm sáu bảy tám chín mười mười một mười hai' },
      { start: 10, end: 20, text: 'một hai ba bốn năm sáu bảy tám chín mười mười một mười hai' },
      { start: 40, end: 44, text: 'Cảm ơn các bạn đã theo dõi' },
    ];
    expect(vadSuspects(lines, [], share)).toEqual([{ start: 40, end: 44 }]);
  });

  it('a chunk with speech that came back nearly empty is heard again', () => {
    const chunks = [{ start: 0, end: 20.4 }];
    expect(vadSuspects([{ start: 2, end: 4, text: 'ừ' }], chunks, share)).toEqual(chunks);
    const full = Array.from({ length: 10 }, (_, k) => ({
      start: k * 2,
      end: k * 2 + 2,
      text: 'lời thật có nhiều chữ',
    }));
    expect(vadSuspects(full, chunks, share)).toEqual([]);
  });

  it('a chunk of near silence is not asked for words', () => {
    const quiet = speechShare(probs(30, [[10, 11, 0.9]]));
    expect(vadSuspects([], [{ start: 9, end: 12 }], quiet)).toEqual([]);
  });
});
