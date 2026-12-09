import { describe, expect, it, vi } from 'vitest';
import type { LanguageHeard } from './native';
import {
  foreignStretches,
  languageMap,
  listenTo,
  probeRanges,
  soundShare,
  type Listener,
  isSpokenIn,
  stretchRanges,
} from './multilingual';

const RATE = 1000;

/** `seconds` of audio: loud where `loud(second)` says so, else a hiss far under speech. */
const audio = (seconds: number, loud: (second: number) => boolean = () => true) => {
  const samples = new Float32Array(seconds * RATE);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = (loud(Math.floor(i / RATE)) ? 0.2 : 0.001) * (i % 2 ? 1 : -1);
  }
  return samples;
};

const probe = (start: number, end: number, language: string, probability = 0.9): LanguageHeard => ({
  start,
  end,
  language,
  probability,
  second: 'en',
  secondProbability: 0.02,
  ms: 1,
});

describe('soundShare', () => {
  it('is the share of the range that is louder than a hiss', () => {
    const samples = audio(10, (s) => s < 4);
    expect(soundShare(samples, RATE, 0, 10)).toBeCloseTo(0.4);
    expect(soundShare(samples, RATE, 0, 4)).toBe(1);
    expect(soundShare(samples, RATE, 4, 10)).toBe(0);
  });

  it('is 0 for a range with nothing in it', () => {
    expect(soundShare(audio(10), RATE, 20, 30)).toBe(0);
  });
});

describe('probeRanges', () => {
  it('puts a window at the start of every stride', () => {
    expect(probeRanges(audio(100), RATE, { length: 10, stride: 30 })).toEqual([
      [0, 10],
      [30, 40],
      [60, 70],
      [90, 100],
    ]);
  });

  it('skips a window with no sound, and cuts the last at the end of the recording', () => {
    const samples = audio(75, (s) => s < 20 || s >= 60);
    expect(probeRanges(samples, RATE, { length: 10, stride: 30 })).toEqual([
      [0, 10],
      [60, 70],
    ]);
    expect(probeRanges(audio(34), RATE, { length: 10, stride: 30 })).toEqual([
      [0, 10],
      [30, 34],
    ]);
  });

  it('does not probe a scrap too short to name a language from', () => {
    expect(probeRanges(audio(32), RATE, { length: 10, stride: 30 })).toEqual([[0, 10]]);
  });
});

describe('languageMap', () => {
  it('takes the language most of the recording is in, and finds nothing else in a meeting in one', () => {
    const map = languageMap([probe(0, 10, 'vi'), probe(60, 70, 'vi'), probe(120, 130, 'vi')]);
    expect(map).toEqual({ main: 'vi', runs: [] });
  });

  it('finds a run of probes in another language, and where the first of them begins', () => {
    const map = languageMap([
      probe(0, 10, 'vi'),
      probe(60, 70, 'vi'),
      probe(120, 130, 'en'),
      probe(180, 190, 'en'),
      probe(240, 250, 'vi'),
      probe(300, 310, 'vi'),
    ]);
    expect(map.main).toBe('vi');
    expect(map.runs).toEqual([{ start: 120, end: 190, language: 'en' }]);
  });

  it('weighs the main language by seconds heard, not by the number of probes', () => {
    const map = languageMap([probe(0, 30, 'en'), probe(60, 70, 'vi'), probe(120, 130, 'vi')]);
    expect(map.main).toBe('en');
    expect(map.runs.map((r) => r.language)).toEqual(['vi']);
  });

  it('keeps two runs apart when the main language comes between them', () => {
    const map = languageMap([
      probe(0, 10, 'vi'),
      probe(60, 70, 'en'),
      probe(120, 130, 'vi'),
      probe(180, 190, 'vi'),
      probe(240, 250, 'ja'),
    ]);
    expect(map.runs).toEqual([
      { start: 60, end: 70, language: 'en' },
      { start: 240, end: 250, language: 'ja' },
    ]);
  });

  it('ignores a probe whisper was not sure of, and leaves a switch it is only half sure of', () => {
    const map = languageMap([
      probe(0, 10, 'vi'),
      probe(60, 70, 'en', 0.3),
      probe(120, 130, 'vi'),
      probe(180, 190, 'ko', 0.2),
      probe(240, 250, 'en', 0.55),
    ]);
    expect(map).toEqual({ main: 'vi', runs: [] });
  });

  it('has no main language when no probe was sure', () => {
    expect(languageMap([probe(0, 10, 'vi', 0.2)])).toEqual({ main: undefined, runs: [] });
    expect(languageMap([])).toEqual({ main: undefined, runs: [] });
  });
});

describe('foreignStretches', () => {
  const lines = [
    { start: 100, end: 108 },
    { start: 112, end: 119 },
    { start: 121, end: 128 },
    { start: 131, end: 139 },
    { start: 142, end: 150 },
  ];

  it('runs from the first line in the run to the last, so it begins and ends at a pause', () => {
    expect(foreignStretches([{ start: 110, end: 135, language: 'en' }], lines)).toEqual([
      { start: 112, end: 139, language: 'en' },
    ]);
  });

  it('keeps a run the first pass wrote nothing in as it was heard', () => {
    expect(foreignStretches([{ start: 200, end: 210, language: 'en' }], lines)).toEqual([
      { start: 200, end: 210, language: 'en' },
    ]);
  });
});

describe('listenTo', () => {
  it('asks for every probe in batches, and says how far it has got', async () => {
    const detectLanguages = vi.fn<Listener['detectLanguages']>(async (_samples, ranges) =>
      ranges.map(([start, end]) => probe(start, end, 'vi')),
    );
    const progress: number[] = [];
    const heard = await listenTo({
      engine: { detectLanguages },
      samples: audio(600),
      sampleRate: RATE,
      listen: { length: 10, stride: 30, audioCtx: 500 },
      onProgress: (percent) => progress.push(percent),
    });
    expect(heard).toHaveLength(20);
    expect(detectLanguages).toHaveBeenCalledTimes(4);
    expect(detectLanguages.mock.calls[0]![2]).toEqual({ audioCtx: 500 });
    expect(progress.at(-1)).toBe(100);
    expect(progress).toEqual(progress.toSorted((a, b) => a - b));
  });

  it('stops between batches when told to', async () => {
    const signal = { aborted: false };
    const detectLanguages = vi.fn<Listener['detectLanguages']>(async (_samples, ranges) => {
      signal.aborted = true;
      return ranges.map(([start, end]) => probe(start, end, 'vi'));
    });
    const heard = await listenTo({
      engine: { detectLanguages },
      samples: audio(600),
      sampleRate: RATE,
      listen: { length: 10, stride: 30 },
      signal,
    });
    expect(detectLanguages).toHaveBeenCalledTimes(1);
    expect(heard).toHaveLength(6);
  });
});

describe('stretchRanges', () => {
  it('hears a short stretch whole and a long one a probe at a time, none too short', () => {
    expect(stretchRanges({ start: 30, end: 36 })).toEqual([[30, 36]]);
    expect(stretchRanges({ start: 30, end: 52 })).toEqual([
      [30, 40],
      [40, 50],
      [42, 52],
    ]);
  });
});

describe('isSpokenIn', () => {
  const probe = (start: number, end: number, language: string, probability: number) => ({
    start,
    end,
    language,
    probability,
    second: 'vi',
    secondProbability: 0,
    ms: 1,
  });

  it('needs the language, sure enough, on at least half of what was probed', () => {
    expect(isSpokenIn([probe(0, 10, 'en', 0.9), probe(10, 20, 'vi', 0.7)], 'en')).toBe(true);
    expect(isSpokenIn([probe(0, 10, 'en', 0.9), probe(10, 30, 'vi', 0.7)], 'en')).toBe(false);
    // Vietnamese speech that whisper is unsure of is not English
    expect(isSpokenIn([probe(0, 10, 'en', 0.5)], 'en')).toBe(false);
    expect(isSpokenIn([], 'en')).toBe(false);
  });
});
