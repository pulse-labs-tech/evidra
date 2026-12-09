import { describe, expect, it } from 'vitest';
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

describe('redecodeAttempts', () => {
  it('adds the second language when the meeting has one', () => {
    expect(redecodeAttempts('none').some((a) => a.language)).toBe(false);
    expect(redecodeAttempts('en').at(-1)).toMatchObject({ language: 'en' });
  });
});
