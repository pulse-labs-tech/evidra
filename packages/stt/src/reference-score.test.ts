import { describe, expect, it } from 'vitest';
import {
  align,
  ideasHeard,
  normaliseWords,
  pooled,
  readNumber,
  scoreRegion,
  termCounts,
} from './reference-score';

const line = (start: number, end: number, text: string) => ({ start, end, text });

describe('readNumber', () => {
  it.each([
    ['0', 'không'],
    ['5', 'năm'],
    ['10', 'mười'],
    ['15', 'mười lăm'],
    ['21', 'hai mươi mốt'],
    ['24', 'hai mươi tư'],
    ['40', 'bốn mươi'],
    ['105', 'một trăm linh năm'],
    ['1000', 'một nghìn'],
    ['2026', 'hai nghìn không trăm hai mươi sáu'],
    ['1500000', 'một triệu năm trăm nghìn'],
  ])('%s → %s', (digits, words) => expect(readNumber(digits)).toBe(words));
});

describe('normaliseWords', () => {
  it('keeps Vietnamese marks, drops punctuation and case', () => {
    expect(normaliseWords('Bên OTT, có phải làm gì không?')).toEqual([
      'bên',
      'ott',
      'có',
      'phải',
      'làm',
      'gì',
      'không',
    ]);
  });
  it('reads numbers, per cents and decimals as words', () => {
    expect(normaliseWords('hơn 40%')).toEqual(['hơn', 'bốn', 'mươi', 'phần', 'trăm']);
    expect(normaliseWords('2,5 giây').join(' ')).toBe('hai phẩy năm giây');
    expect(normaliseWords('1.000 người').join(' ')).toBe('một nghìn người');
  });
  it('treats composed and decomposed marks alike', () => {
    expect(normaliseWords('tiếng'.normalize('NFD'))).toEqual(['tiếng']);
  });
});

describe('align', () => {
  it('counts substitutions, deletions and insertions', () => {
    const a = align(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'e', 'd']);
    expect([a.substitutions, a.deletions, a.insertions]).toEqual([1, 0, 1]);
    const b = align(['a', 'b', 'c'], ['a', 'c']);
    expect([b.substitutions, b.deletions, b.insertions]).toEqual([0, 1, 0]);
    expect(b.ops.find((o) => o.op === 'del')?.ref).toBe('b');
  });
  it('with free ends, words of neighbouring lines around the region are not errors', () => {
    const a = align(['b', 'c'], ['a', 'b', 'c', 'd'], true);
    expect([a.substitutions, a.deletions, a.insertions]).toEqual([0, 0, 0]);
  });
  it('with free ends, words inside the region still count', () => {
    const a = align(['b', 'c', 'd'], ['a', 'b', 'x', 'c', 'd'], true);
    expect(a.insertions).toBe(1);
  });
  it('an empty transcript deletes every reference word', () => {
    expect(align(['a', 'b'], [], true).deletions).toBe(2);
  });
});

describe('scoreRegion', () => {
  const lines = [
    line(0, 3, 'Phần trước.'),
    line(3, 6, 'Bên OTT có phải làm gì không?'),
    line(6, 9, 'Không cần.'),
    line(20, 23, 'Ngoài vùng.'),
  ];
  it('scores only the lines whose middle is in the region, with a slack', () => {
    const r = scoreRegion('bên OTT có phải làm gì không? Không cần.', lines, { from: 3, to: 9 });
    expect(r.wer).toBe(0);
    expect(r.words).toBe(9);
  });
  it('lost speech shows as deletions, a wrong word as a substitution', () => {
    const r = scoreRegion('bên OTT có phải làm gì không? Không cần làm.', lines, {
      from: 3,
      to: 9,
    });
    expect(r.deletions).toBe(1);
    const s = scoreRegion('bên IPTV có phải làm gì không? Không cần.', lines, { from: 3, to: 9 });
    expect(s.substitutions).toBe(1);
  });
  it('pools regions by words, not by averaging rates', () => {
    const a = scoreRegion('a b c d', [line(0, 1, 'a b c d')], { from: 0, to: 1 });
    const b = scoreRegion('e f', [line(10, 11, 'e')], { from: 10, to: 11 });
    expect(pooled([a, b])).toMatchObject({ words: 6, errors: 1, wer: 16.7 });
  });
});

describe('termCounts', () => {
  it('counts terms and negations said against heard', () => {
    const [ott, khong] = termCounts(
      'OTT không làm, OTT không',
      [line(0, 2, 'IPTV không làm, OTT')],
      ['OTT', 'không'],
    );
    expect(ott).toMatchObject({ said: 2, right: 1, missing: 1, extra: 0 });
    expect(khong).toMatchObject({ said: 2, right: 1, missing: 1 });
  });
});

describe('ideasHeard', () => {
  const ideas = [
    {
      id: 'i1',
      label: 'hoa hồng hơn 40%',
      at: [1000, 1080] as [number, number],
      all: [['40%', 'bốn mươi phần trăm']],
    },
    {
      id: 'i2',
      label: 'Apple TV, CMS',
      at: [1130, 1175] as [number, number],
      all: [['apple tv'], ['cms']],
    },
  ];
  it('matches each group anywhere in the window, accents and case ignored', () => {
    const heard = ideasHeard(ideas, [
      line(1020, 1024, 'có nhãn hàng tới hơn 40%'),
      line(1140, 1144, 'bên Apple TV chưa test được'),
      line(1150, 1153, 'CMS cũng vậy'),
    ]);
    expect(heard.map((h) => h.heard)).toEqual([true, true]);
  });
  it('names the groups that are missing', () => {
    const heard = ideasHeard(ideas, [
      line(1020, 1024, 'có nhãn hàng tới hơn 1 phần trăm'),
      line(1140, 1144, 'bên Apple TV chưa test được'),
    ]);
    expect(heard[0]!.heard).toBe(false);
    expect(heard[1]!.missing).toEqual([['cms']]);
  });
});
