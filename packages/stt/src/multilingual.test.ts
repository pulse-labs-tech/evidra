import { describe, expect, it } from 'vitest';
import { splitAtPauses, transcribeMultilingual } from './multilingual';

const RATE = 16_000;
/** `seconds` of a steady tone of the given loudness */
const tone = (seconds: number, level: number) => new Float32Array(seconds * RATE).fill(level);
const join = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
};

describe('splitAtPauses', () => {
  it('keeps a short recording whole', () => {
    expect(splitAtPauses(tone(20, 0.3), RATE)).toEqual([{ start: 0, end: 20 }]);
  });

  it('cuts at the pause, never inside speech, and covers everything', () => {
    // 22 s of speech, a 1 s pause, 40 s of speech
    const chunks = splitAtPauses(join(tone(22, 0.3), tone(1, 0), tone(40, 0.3)), RATE);
    expect(chunks[0]!.start).toBe(0);
    expect(chunks[0]!.end).toBeGreaterThan(22);
    expect(chunks[0]!.end).toBeLessThan(23);
    expect(chunks.at(-1)!.end).toBeCloseTo(63, 5);
    for (const chunk of chunks) expect(chunk.end - chunk.start).toBeLessThanOrEqual(30.001);
    // each piece starts where the one before ended: nothing is skipped, nothing heard twice
    expect(chunks.slice(1).map((c) => c.start)).toEqual(chunks.slice(0, -1).map((c) => c.end));
  });

  it('cuts a recording that is silent all through every 30 s', () => {
    const chunks = splitAtPauses(tone(100, 0), RATE);
    expect(chunks.map((c) => Math.round(c.end - c.start))).toEqual([30, 30, 30, 10]);
  });
});

// a fake decoder: what a clip holds is told by its loudest sample, 0.9 Vietnamese, 0.5 English, 0.1 Thai
const language = (clip: Float32Array) => {
  const peak = clip.reduce((max, x) => Math.max(max, x), 0);
  return peak > 0.7 ? 'vi' : peak > 0.3 ? 'en' : 'th';
};
const say: Record<string, string> = { vi: 'xin chào các bạn', en: 'hello everyone', th: 'สวัสดี' };

function engine(confidence: Record<string, number> = {}) {
  const calls: { language: string; seconds: number }[] = [];
  return {
    calls,
    transcribe: async (
      clip: Float32Array,
      options: { language: string },
      onSegment: (s: { start: number; end: number; text: string; confidence: number }) => void,
    ) => {
      const heard = language(clip);
      // "auto" hears the clip as it is; a language asked for is written even if it is not spoken
      const used = options.language === 'auto' ? heard : options.language;
      calls.push({ language: options.language, seconds: clip.length / RATE });
      onSegment({
        start: 0,
        end: clip.length / RATE,
        text: say[used] ?? '',
        confidence: used === heard ? (confidence[used] ?? 0.9) : 0.3,
      });
      return { language: used, audioSeconds: clip.length / RATE, decodeMs: 10 };
    },
  };
}

const run = (samples: Float32Array, e = engine(), sub = 'en') =>
  transcribeMultilingual({
    engine: e,
    samples,
    sampleRate: RATE,
    options: { language: 'vi' },
    main: 'vi',
    sub,
    attempts: [],
  });

describe('transcribeMultilingual', () => {
  it('hears each piece in the language it is spoken in', async () => {
    // 20 s Vietnamese, 1 s pause, 20 s English, 1 s pause, 20 s Vietnamese
    const samples = join(tone(20, 0.9), tone(1, 0), tone(20, 0.5), tone(1, 0), tone(20, 0.9));
    const { segments, stats, spokenIn } = await run(samples);
    expect(segments.map((s) => s.text)).toEqual([
      'xin chào các bạn',
      'hello everyone',
      'xin chào các bạn',
    ]);
    expect(spokenIn.map((s) => s.language)).toEqual(['vi', 'en', 'vi']);
    expect(stats.language).toBe('vi');
    // times are the recording's, and the segments are numbered in order
    expect(segments[1]!.start).toBeCloseTo(segments[0]!.end, 0);
    expect(segments.map((s) => s.index)).toEqual([0, 1, 2]);
  });

  it('hears a piece again in the main language when it is in one the meeting did not name', async () => {
    const e = engine();
    const { segments } = await run(join(tone(20, 0.1), tone(1, 0), tone(25, 0.9)), e);
    // the Thai piece is decoded again as Vietnamese; the decoder is no surer of that (0.3 < 0.9), but
    // the first had nothing to keep either way: the piece is hers in the meeting's language
    expect(e.calls.filter((c) => c.language === 'vi')).toHaveLength(1);
    expect(segments).toHaveLength(2);
  });

  it('keeps the sub language only when the decoder is sure of it', async () => {
    const unsure = engine({ en: 0.4 });
    const samples = join(tone(20, 0.5), tone(1, 0), tone(25, 0.9));
    await run(samples, unsure);
    expect(unsure.calls.map((c) => c.language)).toEqual(['auto', 'vi', 'auto']);
    const sure = engine({ en: 0.9 });
    await run(samples, sure);
    expect(sure.calls.map((c) => c.language)).toEqual(['auto', 'auto']);
  });

  it('with no sub language, anything but the main language is heard again in the main', async () => {
    const e = engine();
    await run(join(tone(20, 0.5), tone(1, 0), tone(25, 0.9)), e, 'none');
    expect(e.calls.map((c) => c.language)).toEqual(['auto', 'vi', 'auto']);
  });

  it('reports progress up to 100 and stops when aborted', async () => {
    const percents: number[] = [];
    const signal = { aborted: false };
    const e = engine();
    const result = await transcribeMultilingual({
      engine: e,
      samples: join(tone(20, 0.9), tone(1, 0), tone(30, 0.9)),
      sampleRate: RATE,
      options: { language: 'vi' },
      main: 'vi',
      sub: 'en',
      attempts: [],
      signal,
      onProgress: (p) => {
        percents.push(p);
        signal.aborted = true;
      },
    });
    expect(percents.at(-1)).toBeLessThan(100);
    expect(result.segments.length).toBeLessThan(2);
  });
});
