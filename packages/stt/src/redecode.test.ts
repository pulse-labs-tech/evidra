import { describe, expect, it, vi } from 'vitest';
import { isFabricated } from './guard';
import {
  applyRedecoded,
  confidenceOf,
  isHealthy,
  lostStretches,
  redecode,
  redecodeAttempts,
  repeatsItself,
  transcribeWithRetry,
  type Heard,
} from './redecode';

const seg = (start: number, end: number, text: string, confidence?: number): Heard => ({
  start,
  end,
  text,
  ...(confidence !== undefined && { confidence }),
});

describe('repeatsItself', () => {
  it('finds a clause said twice, in any case or punctuation', () => {
    expect(
      repeatsItself(
        'Điều này là một trong những việc mà tôi đã làm. Điều này là một trong những việc mà',
      ),
    ).toBe(true);
  });

  it('leaves speech that only repeats a short phrase', () => {
    expect(repeatsItself('Xe kia đâu ta, xe kia đâu ta')).toBe(false);
    expect(repeatsItself('Thì em nhắn qua rồi, nhắn kêu qua rồi')).toBe(false);
  });
});

describe('lostStretches', () => {
  it('finds the windows the guard drops, merged with their neighbours', () => {
    const stretches = lostStretches([
      seg(0, 5, 'Xin chào mọi người hôm nay chúng ta họp'),
      seg(30, 59.98, 'Hãy subscribe cho kênh Ghiền Mì Gõ'),
      seg(60, 63, 'Nó đang lên kìa'),
    ]);
    expect(stretches).toEqual([{ start: 30, end: 59.98 }]);
  });

  it('finds one line said over and over', () => {
    const loop = [10, 11, 12, 13].map((at) => seg(at, at + 1, 'Cà phê này quốc hả?'));
    expect(lostStretches([seg(0, 9, 'Mở đầu cuộc họp hôm nay'), ...loop])).toEqual([
      { start: 10, end: 14 },
    ]);
  });

  it('keeps a short acknowledgement said twice', () => {
    expect(lostStretches([seg(0, 5, 'Dạ'), seg(5, 10, 'Dạ'), seg(10, 15, 'Rồi tiếp')])).toEqual([]);
  });

  it('finds a window that is one clause said twice, though no line is an outro', () => {
    const stretches = lostStretches([
      seg(
        30,
        40.57,
        'Điều này là một trong những việc mà tôi đã làm trong thời gian qua. Điều này là',
      ),
      seg(40.57, 59.98, 'một trong những việc mà tôi đã làm trong thời gian qua.'),
    ]);
    expect(stretches).toEqual([{ start: 30, end: 59.98 }]);
  });

  it('finds nothing in ordinary speech', () => {
    expect(
      lostStretches([
        seg(0, 5, 'Thì bây giờ nó có vấn đề là trường hợp'),
        seg(5, 9, 'nó nổi lưu thì bên kia không lấy được'),
        seg(9, 14, 'cái sản phẩm đó nên mình phải làm lại'),
      ]),
    ).toEqual([]);
  });
});

describe('isHealthy', () => {
  const window = { start: 30, end: 60 };

  it('accepts speech at the pace of speech', () => {
    const text = Array.from({ length: 70 }, (_, i) => `từ${i}`).join(' ');
    expect(isHealthy([seg(30, 60, text)], window)).toBe(true);
  });

  it('refuses nothing, an outro and a nearly empty window', () => {
    expect(isHealthy([], window)).toBe(false);
    expect(isHealthy([seg(30, 60, 'Hãy subscribe cho kênh để không bỏ lỡ')], window)).toBe(false);
    expect(isHealthy([seg(30, 60, 'Dạ.')], window)).toBe(false);
  });
});

describe('confidenceOf', () => {
  it('weighs each segment by its words', () => {
    expect(confidenceOf([seg(0, 1, 'một hai ba bốn', 0.9), seg(1, 2, 'năm', 0.5)])).toBeCloseTo(
      0.82,
    );
    expect(confidenceOf([])).toBe(0);
  });
});

describe('redecode', () => {
  const sampleRate = 10;
  const samples = new Float32Array(100 * sampleRate);
  const speech = (words: number) => Array.from({ length: words }, (_, i) => `từ${i}`).join(' ');

  it('decodes the stretch again from earlier and keeps the surest healthy candidate', async () => {
    const clips: number[] = [];
    const result = await redecode({
      samples,
      sampleRate,
      stretches: [{ start: 30, end: 60 }],
      attempts: [{ before: 0 }, { before: 6 }, { before: 12, language: 'en' }],
      decode: async (clip, language) => {
        clips.push(clip.length / sampleRate);
        // the first try writes an outro again; the others hear it, the English one with less certainty
        if (clips.length === 1) return [seg(0, 30, 'Hãy subscribe cho kênh Ghiền Mì Gõ')];
        return [seg(6, 36, speech(70), language === 'en' ? 0.4 : 0.8)];
      },
    });
    expect(clips).toEqual([30, 36, 42]);
    expect(result).toHaveLength(1);
    expect(result[0]!.segments).toHaveLength(1);
    // the clip started at 24 s, so 6 s into it is 30 s into the recording
    expect(result[0]!.segments[0]).toMatchObject({ start: 30, end: 60, confidence: 0.8 });
  });

  it('leaves a stretch with no healthy candidate empty', async () => {
    const result = await redecode({
      samples,
      sampleRate,
      stretches: [{ start: 30, end: 60 }],
      attempts: [{ before: 0 }, { before: 6 }],
      decode: async () => [seg(0, 30, 'Hãy subscribe cho kênh Ghiền Mì Gõ')],
    });
    expect(result[0]!.segments).toEqual([]);
  });

  it('tries another language only where that language was heard, asking once per stretch', async () => {
    const asked: string[] = [];
    const tried: (string | undefined)[] = [];
    const result = await redecode({
      samples,
      sampleRate,
      stretches: [{ start: 30, end: 60 }],
      attempts: [{ before: 0 }, { before: 6, language: 'en' }, { before: 12, language: 'en' }],
      spokenIn: async (_stretch, language) => {
        asked.push(language);
        return false; // Vietnamese speech: English would be a translation of it
      },
      decode: async (_clip, language) => {
        tried.push(language);
        return [seg(0, 30, 'Hãy subscribe cho kênh Ghiền Mì Gõ')];
      },
    });
    expect(asked).toEqual(['en']);
    expect(tried).toEqual([undefined]);
    expect(result[0]!.segments).toEqual([]);
  });

  it('stops when told to', async () => {
    const signal = { aborted: false };
    let calls = 0;
    const result = await redecode({
      samples,
      sampleRate,
      stretches: [
        { start: 10, end: 40 },
        { start: 50, end: 80 },
      ],
      attempts: [{ before: 0 }],
      signal,
      decode: async () => {
        calls++;
        signal.aborted = true;
        return [];
      },
    });
    // the stretch in hand is finished (empty here); the next is never started
    expect(calls).toBe(1);
    expect(result).toHaveLength(1);
  });
});

describe('applyRedecoded', () => {
  it('swaps the lost stretch for what came back and keeps the rest in order', () => {
    const before = [seg(0, 5, 'một'), seg(30, 59.98, 'Hãy subscribe'), seg(60, 65, 'ba')];
    const redone = [
      {
        stretch: { start: 30, end: 59.98 },
        segments: [seg(31, 40, 'hai'), seg(41, 58, 'hai hai')],
      },
    ];
    expect(applyRedecoded(before, redone).map((s) => s.text)).toEqual([
      'một',
      'hai',
      'hai hai',
      'ba',
    ]);
  });

  it('keeps what the first pass had where nothing came back', () => {
    const before = [seg(30, 59.98, 'Hãy subscribe')];
    expect(applyRedecoded(before, [{ stretch: { start: 30, end: 59.98 }, segments: [] }])).toEqual(
      before,
    );
  });
});

describe('transcribeWithRetry', () => {
  const sampleRate = 10;
  const samples = new Float32Array(100 * sampleRate);
  const words = Array.from({ length: 70 }, (_, i) => `từ${i}`).join(' ');

  /** An engine that writes an outro over 30–60 s the first time and hears the stretch the second. */
  const engine = () => {
    const calls: { seconds: number; language: string }[] = [];
    return {
      calls,
      transcribe: async (
        clip: Float32Array,
        options: { language: string },
        onSegment: (s: Heard) => void,
        onProgress: (percent: number) => void,
      ) => {
        calls.push({ seconds: clip.length / sampleRate, language: options.language });
        onProgress(100);
        if (calls.length === 1) {
          onSegment(seg(0, 5, 'Xin chào mọi người hôm nay chúng ta họp', 0.9));
          onSegment(seg(30, 59.98, 'Hãy subscribe cho kênh Ghiền Mì Gõ', 0.5));
        } else {
          onSegment(seg(8, 38, words, 0.8));
        }
        return { language: 'vi' };
      },
    };
  };

  it('hears a lost stretch again and replaces it, in the language the first pass settled on', async () => {
    const heard = engine();
    const redone: unknown[] = [];
    const result = await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'auto' },
      attempts: [{ before: 8 }],
      onRedone: (r) => redone.push(r),
    });
    expect(heard.calls).toEqual([
      { seconds: 100, language: 'auto' },
      { seconds: 38, language: 'vi' },
    ]);
    expect(result.segments.map((s) => [s.start, s.end])).toEqual([
      [0, 5],
      [30, 60],
    ]);
    expect(redone).toHaveLength(1);
  });

  it('decodes a lost stretch in the second language only where the stretch was heard in it', async () => {
    const run = async (heardAs: string | undefined) => {
      const heard = {
        ...engine(),
        ...(heardAs && {
          detectLanguages: async (_samples: Float32Array, ranges: [number, number][]) =>
            ranges.map(([start, end]) => ({
              start,
              end,
              language: heardAs,
              probability: 0.9,
              second: 'vi',
              secondProbability: 0.05,
              ms: 1,
            })),
        }),
      };
      // the Vietnamese try comes back with the outro again; only English could fill the stretch
      const vietnamese = heard.transcribe;
      heard.transcribe = async (clip, options, onSegment, onProgress) =>
        heard.calls.length && options.language !== 'en'
          ? (heard.calls.push({ seconds: 0, language: options.language }), { language: 'vi' })
          : vietnamese(clip, options, onSegment, onProgress);
      await transcribeWithRetry({
        engine: heard,
        samples,
        sampleRate,
        options: { language: 'vi' },
        attempts: [{ before: 8 }, { before: 8, language: 'en' }],
      });
      return heard.calls.map((c) => c.language);
    };
    expect(await run('vi')).toEqual(['vi', 'vi']);
    expect(await run(undefined)).toEqual(['vi', 'vi']);
    expect(await run('en')).toEqual(['vi', 'vi', 'en']);
  });

  it('stops at the first healthy try and reports the second pass as it goes', async () => {
    const heard = engine();
    const checks: number[] = [];
    const progress: number[] = [];
    await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'vi' },
      attempts: [{ before: 8 }, { before: 15 }],
      onProgress: (p) => progress.push(p),
      onCheck: (p) => checks.push(p),
    });
    // the first try came back healthy: the second is never decoded
    expect(heard.calls).toEqual([
      { seconds: 100, language: 'vi' },
      { seconds: 38, language: 'vi' },
    ]);
    expect(progress.at(-1)).toBe(100);
    expect(checks[0]).toBe(0);
    expect(checks.at(-1)).toBe(100);
    expect(checks).toEqual(checks.toSorted((a, b) => a - b));
  });

  it('says nothing of a second pass when nothing was lost', async () => {
    const checks: number[] = [];
    await transcribeWithRetry({
      engine: {
        transcribe: async (_clip, _options, onSegment) => {
          onSegment(seg(0, 5, 'Xin chào mọi người hôm nay chúng ta họp', 0.9));
          return { language: 'vi' };
        },
      },
      samples,
      sampleRate,
      options: { language: 'vi' },
      attempts: [{ before: 8 }],
      onCheck: (p) => checks.push(p),
    });
    expect(checks).toEqual([]);
  });

  it('makes a single pass when there is nothing to try', async () => {
    const heard = engine();
    const result = await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'vi' },
      attempts: [],
    });
    expect(heard.calls).toHaveLength(1);
    expect(result.segments).toHaveLength(2);
  });
});

describe('transcribeWithRetry, listening first', () => {
  const sampleRate = 10;
  // loud all through, so every window gets a probe
  const samples = new Float32Array(100 * sampleRate).fill(0.2);
  const probeAt = (start: number, end: number, language: string) => ({
    start,
    end,
    language,
    probability: 0.9,
    second: 'pt',
    secondProbability: 0.02,
    ms: 1,
  });
  const english = 'ask not what your country can do for you ask what you can do for your country';

  /** Vietnamese everywhere, but 40–60 s, which is English and which a Vietnamese pass writes over. */
  const engine = () => {
    const calls: { seconds: number; language: string }[] = [];
    return {
      calls,
      detectLanguages: async (_samples: Float32Array, ranges: [number, number][]) =>
        ranges.map(([start, end]) => probeAt(start, end, start >= 40 && start < 60 ? 'en' : 'vi')),
      transcribe: async (
        clip: Float32Array,
        options: { language: string },
        onSegment: (s: Heard) => void,
        onProgress: (percent: number) => void,
      ) => {
        calls.push({ seconds: clip.length / sampleRate, language: options.language });
        onProgress(100);
        if (clip.length === samples.length) {
          onSegment(seg(0, 8, 'Xin chào mọi người hôm nay chúng ta bắt đầu cuộc họp', 0.9));
          onSegment(seg(41, 49, 'hỏi những gì nước của anh có thể làm cho anh hôm nay đó', 0.95));
          onSegment(seg(70, 78, 'Chúng ta chuyển sang phần tiếp theo của cuộc họp nhé', 0.9));
        } else if (options.language === 'en') {
          onSegment(seg(0, 8, english, 0.9));
        }
        return { language: options.language };
      },
    };
  };

  it('decodes in the language most of the recording is in, not the one asked for', async () => {
    const heard = engine();
    const result = await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'auto' },
      attempts: [],
      listen: { length: 10, stride: 20 },
    });
    expect(heard.calls[0]).toEqual({ seconds: 100, language: 'vi' });
    expect(result.stats.language).toBe('vi');
  });

  it('decodes a stretch in another language again in that language and swaps it in', async () => {
    const heard = engine();
    const redone: { stretch: { language?: string } }[][] = [];
    const result = await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'auto' },
      attempts: [{ before: 7 }],
      listen: { length: 10, stride: 20 },
      onRedone: (r) => redone.push(r),
    });
    expect(heard.calls).toEqual([
      { seconds: 100, language: 'vi' },
      { seconds: 8, language: 'en' },
    ]);
    expect(result.segments.map((s) => s.text)).toEqual([
      'Xin chào mọi người hôm nay chúng ta bắt đầu cuộc họp',
      english,
      'Chúng ta chuyển sang phần tiếp theo của cuộc họp nhé',
    ]);
    expect(result.segments[1]).toMatchObject({ start: 41, end: 49 });
    expect(redone).toHaveLength(1);
    expect(redone[0]![0]!.stretch.language).toBe('en');
  });

  it('keeps what the first pass wrote when the other language does not come back healthy', async () => {
    const heard = engine();
    const original = heard.transcribe;
    heard.transcribe = async (clip, options, onSegment, onProgress) =>
      options.language === 'en'
        ? { language: 'en' }
        : original(clip, options, onSegment, onProgress);
    const result = await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'auto' },
      attempts: [],
      listen: { length: 10, stride: 20 },
    });
    expect(result.segments.map((s) => s.start)).toEqual([0, 41, 70]);
  });

  it('makes no second pass for a meeting in one language', async () => {
    const heard = engine();
    heard.detectLanguages = async (_samples, ranges) =>
      ranges.map(([start, end]) => probeAt(start, end, 'vi'));
    await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'auto' },
      attempts: [],
      listen: { length: 10, stride: 20 },
    });
    expect(heard.calls).toHaveLength(1);
  });

  it('does not listen when it was not asked to', async () => {
    const heard = engine();
    const detect = vi.spyOn(heard, 'detectLanguages');
    await transcribeWithRetry({
      engine: heard,
      samples,
      sampleRate,
      options: { language: 'vi' },
      attempts: [],
    });
    expect(detect).not.toHaveBeenCalled();
  });
});

describe('redecodeAttempts', () => {
  it('adds the second language when the meeting has one', () => {
    expect(redecodeAttempts('none').some((a) => a.language)).toBe(false);
    expect(redecodeAttempts('en').at(-1)).toMatchObject({ language: 'en' });
  });
});

describe('transcribeWithRetry with chunks', () => {
  it('decodes each chunk on its own and shifts its times to the recording', async () => {
    const seen: number[] = [];
    const engine = {
      async transcribe(
        clip: Float32Array,
        _options: { language: string },
        onSegment: (s: { start: number; end: number; text: string; confidence: number }) => void,
        onProgress: (p: number) => void,
      ) {
        seen.push(clip.length / 16_000);
        onSegment({ start: 1, end: 2, text: `câu ${seen.length}`, confidence: 0.9 });
        onProgress(100);
        return { language: 'vi', audioSeconds: clip.length / 16_000, decodeMs: 10, segments: 1 };
      },
    };
    const progress: number[] = [];
    const { stats, segments } = await transcribeWithRetry({
      engine,
      samples: new Float32Array(16_000 * 100),
      sampleRate: 16_000,
      options: { language: 'vi' },
      attempts: [],
      chunks: [
        { start: 0, end: 20 },
        { start: 50, end: 70 },
      ],
      onProgress: (p) => progress.push(p),
    });
    expect(seen).toEqual([20, 20]);
    expect(segments.map((s) => [s.start, s.end])).toEqual([
      [1, 2],
      [51, 52],
    ]);
    expect(stats.audioSeconds).toBe(100);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    expect(progress.at(-1)).toBe(100);
  });
});

describe('transcribeWithRetry with suspects', () => {
  it('hears a suspect stretch again even when it is shorter than a lost one', async () => {
    const clips: number[] = [];
    const engine = {
      async transcribe(
        clip: Float32Array,
        _options: { language: string },
        onSegment: (s: { start: number; end: number; text: string; confidence: number }) => void,
      ) {
        clips.push(clip.length / 16_000);
        if (clips.length === 1) onSegment({ start: 10, end: 12, text: 'ừ', confidence: 0.5 });
        return { language: 'vi', audioSeconds: clip.length / 16_000, decodeMs: 1, segments: 1 };
      },
    };
    const { redone } = await transcribeWithRetry({
      engine,
      samples: new Float32Array(16_000 * 60),
      sampleRate: 16_000,
      options: { language: 'vi' },
      attempts: [{ before: 7 }],
      suspects: () => [{ start: 10, end: 12 }],
    });
    expect(redone.map((r) => r.stretch)).toEqual([{ start: 10, end: 12 }]);
    expect(clips).toEqual([60, 9]);
  });
});

describe('isHealthy refuses an outro', () => {
  const outro = [
    {
      start: 658,
      end: 665.84,
      text: 'Các bạn hãy đăng kí cho kênh lalaschool Để không bỏ lỡ những video hấp dẫn',
      confidence: 0.6,
    },
  ];
  it('a short invented outro, too short for the guard, is not a healthy candidate', () => {
    expect(isFabricated(outro[0]!)).toBe(false);
    expect(isHealthy(outro, { start: 658, end: 666 })).toBe(false);
  });
});

describe('a second pass that comes back with an outro', () => {
  it('keeps the first pass’s words', async () => {
    const first = [
      { start: 650, end: 657, text: 'ID chương trình ID chapter', confidence: 0.7 },
      {
        start: 657,
        end: 666,
        text: 'Có cái trường hợp mà người ta map sai hay gì đó thì',
        confidence: 0.7,
      },
    ];
    const redone = await redecode({
      samples: new Float32Array(16_000 * 700),
      sampleRate: 16_000,
      stretches: [{ start: 657, end: 666 }],
      attempts: [{ before: 7 }, { before: 15 }],
      decode: async (clip, _language, stretch) => [
        {
          // in the clip's own times: the clip ends where the stretch does
          start: stretch.start - (stretch.end - clip.length / 16_000),
          end: stretch.start - (stretch.end - clip.length / 16_000) + 8.84,
          text: 'Các bạn hãy đăng kí cho kênh lalaschool Để không bỏ lỡ những video hấp dẫn',
          confidence: 0.6,
        },
      ],
    });
    expect(redone[0]!.segments).toEqual([]);
    expect(applyRedecoded(first, redone)).toEqual(first);
  });
});

describe('transcribeWithRetry with chunks, aborted', () => {
  it('stops between chunks once aborted', async () => {
    const signal = { aborted: false };
    let calls = 0;
    const engine = {
      async transcribe(clip: Float32Array) {
        calls++;
        signal.aborted = true;
        return { language: 'vi', audioSeconds: clip.length / 16_000, decodeMs: 1, segments: 0 };
      },
    };
    await transcribeWithRetry({
      engine,
      samples: new Float32Array(16_000 * 60),
      sampleRate: 16_000,
      options: { language: 'vi' },
      attempts: [],
      chunks: [
        { start: 0, end: 20 },
        { start: 20, end: 40 },
        { start: 40, end: 60 },
      ],
      signal,
    });
    expect(calls).toBe(1);
  });
});
