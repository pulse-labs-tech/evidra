import { describe, expect, it } from 'vitest';
import { findMatches, foldText } from './text-match';

const marked = (text: string, query: string) =>
  findMatches(text, query).map(([start, end]) => text.slice(start, end));

describe('foldText', () => {
  it('drops case and Vietnamese diacritics, đ included', () => {
    expect(foldText('Họp ĐỊNH KỲ đầu tuần')).toBe('hop dinh ky dau tuan');
  });
});

describe('findMatches', () => {
  it('finds Vietnamese typed with or without its marks', () => {
    expect(marked('Cuộc họp sản phẩm', 'hop')).toEqual(['họp']);
    expect(marked('Cuộc họp sản phẩm', 'HỌP')).toEqual(['họp']);
    expect(marked('Đường đi', 'duong')).toEqual(['Đường']);
  });

  it('reports every match, in order and without overlap', () => {
    expect(findMatches('An an AN', 'an')).toEqual([
      [0, 2],
      [3, 5],
      [6, 8],
    ]);
    expect(findMatches('aaa', 'aa')).toEqual([[0, 2]]);
  });

  it('keeps a decomposed letter whole, marks included', () => {
    const decomposed = 'Cuộc họp'.normalize('NFD');
    expect(marked(decomposed, 'hop')).toEqual(['họp'.normalize('NFD')]);
    expect(marked(decomposed, 'cuo')).toEqual(['Cuộ'.normalize('NFD')]);
  });

  it('ignores surrounding space and matches nothing for an empty query', () => {
    expect(marked('lộ trình quý', '  trinh ')).toEqual(['trình']);
    expect(findMatches('anything', '   ')).toEqual([]);
    expect(findMatches('anything', 'zzz')).toEqual([]);
  });
});
