import { describe, expect, it } from 'vitest';
import { isFabricated } from './guard';
import { isForeignTerm, parseTranscript, scoreTranscript } from './transcript-metrics';

describe('parseTranscript', () => {
  it('reads the timed lines the bench prints, with or without the DROP mark', () => {
    expect(
      parseTranscript(
        'median -21.0 dBFS\nDROP [0.00 → 29.98] Hãy subscribe\n[90.00 → 92.54] Nói được đấy',
      ),
    ).toEqual([
      { start: 0, end: 29.98, text: 'Hãy subscribe' },
      { start: 90, end: 92.54, text: 'Nói được đấy' },
    ]);
  });

  it('reads a transcript that has only start times: a line ends where the next begins', () => {
    expect(parseTranscript('[00:05] một\n[01:02:03] hai\n[01:02:10] ba')).toEqual([
      { start: 5, end: 3723, text: 'một' },
      { start: 3723, end: 3730, text: 'hai' },
      { start: 3730, end: 3733, text: 'ba' },
    ]);
  });
});

describe('isForeignTerm', () => {
  it('tells acronyms and English words from Vietnamese written without marks', () => {
    const foreign = ['IPTV', 'OTT', 'ID', 'episode', 'entertainment', 'chapter'];
    const vietnamese = ['toi', 'khong', 'nguoi', 'anh', 'chua', 'a', 'Nhung'];
    expect(foreign.filter((word) => !isForeignTerm(word))).toEqual([]);
    expect(vietnamese.filter(isForeignTerm)).toEqual([]);
  });

  it('never counts a word that carries a Vietnamese mark', () => {
    expect(isForeignTerm('không')).toBe(false);
    expect(isForeignTerm('Việt')).toBe(false);
  });
});

describe('scoreTranscript', () => {
  const line = (start: number, end: number, text: string) => ({ start, end, text });

  it('counts words, foreign terms and the spellings of the acronym', () => {
    const score = scoreTranscript(
      [line(0, 4, 'Cái IPTV này chạy OTT'), line(4, 8, 'em hỏi iptv, còn ipt thì sao')],
      isFabricated,
    );
    expect(score).toMatchObject({
      lines: 2,
      words: 12,
      foreignTerms: 4, // IPTV, OTT, iptv, ipt
      iptvRight: 2,
      iptvWrong: 1,
    });
  });

  it('counts the seconds of a line the model invented, and leaves them out of the words', () => {
    const score = scoreTranscript(
      [line(0, 30, 'Hãy subscribe cho kênh để không bỏ lỡ video'), line(30, 33, 'Nó đang lên kìa')],
      isFabricated,
    );
    expect(score).toMatchObject({ lines: 1, words: 4, fakeLines: 1, fakeSeconds: 30 });
  });

  it('counts a line that repeats the one before it as a loop, every repeat', () => {
    const score = scoreTranscript(
      [
        line(0, 2, 'Nó đang lên kìa.'),
        line(2, 4, 'Nó đang lên kìa'),
        line(4, 6, 'nó đang lên kìa!'),
        line(6, 8, 'Rồi sao nữa'),
      ],
      isFabricated,
    );
    expect(score.loopSeconds).toBe(4);
    // the repeats add time to the loop and nothing to the words
    expect(score).toMatchObject({ lines: 2, words: 7 });
  });
});
