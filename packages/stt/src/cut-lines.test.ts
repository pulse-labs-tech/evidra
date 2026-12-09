import { describe, expect, it } from 'vitest';
import { joinCutLines } from './cut-lines';

// lines as whisper.cpp gives them with max_len 80 and split_on_word (from the reference recording)
const cut = {
  start: 254.0,
  end: 258.4,
  text: 'được đúng không? Em phải xác định là điều kiện của chương trình đã hoàn thành,',
};

describe('joinCutLines', () => {
  it('joins a line our cut split from the one before', () => {
    const lines = [
      {
        start: 250,
        end: 254,
        text: 'Vì khi mà em bật lên mà em đi lấy ID mà người ta chưa lập lên IPTV em mới lấy',
      },
      { start: 254, end: 256.1, text: 'được đúng không?' },
    ];
    expect(joinCutLines(lines, 80)).toEqual([
      {
        start: 250,
        end: 256.1,
        text: 'Vì khi mà em bật lên mà em đi lấy ID mà người ta chưa lập lên IPTV em mới lấy được đúng không?',
      },
    ]);
  });

  it('keeps lines whisper itself set apart', () => {
    const lines = [
      { start: 1, end: 2.5, text: 'Apple TV thôi' },
      { start: 2.5, end: 4, text: 'tại vì nó giống nhau đúng không?' },
    ];
    expect(joinCutLines(lines, 80)).toEqual(lines);
  });

  it('keeps a full line that ends a sentence, follows a pause, or is followed by a capital', () => {
    const full = { start: 0, end: 4, text: cut.text.replace(/,$/, '.') };
    const next = { start: 4, end: 5, text: 'thì nó lên được' };
    expect(joinCutLines([full, next], 80)).toHaveLength(2);
    expect(joinCutLines([cut, { ...next, start: cut.end + 0.4 }], 80)).toHaveLength(2);
    expect(
      joinCutLines([cut, { ...next, start: cut.end, text: 'IPTV thì nó lên được' }], 80),
    ).toHaveLength(2);
  });

  it('joins at most two cuts’ worth, so a line stays a place to jump to', () => {
    const word = (n: number) => Array.from({ length: n }, () => 'chữ').join(' ');
    // 79 characters each: full, the next word did not fit
    const lines = [0, 1, 2].map((i) => ({ start: i * 4, end: i * 4 + 4, text: word(20) }));
    const joined = joinCutLines(lines, 80);
    expect(joined.map((l) => [l.start, l.end])).toEqual([
      [0, 8],
      [8, 12],
    ]);
    expect(joined.map((l) => l.text).join(' ')).toBe(lines.map((l) => l.text).join(' '));
  });

  it('never changes a word', () => {
    const lines = [cut, { start: cut.end, end: 260, text: ' truyền thị và hiển ' }];
    const joined = joinCutLines(lines, 80);
    expect(joined.map((l) => l.text).join(' ')).toBe(`${cut.text} truyền thị và hiển`);
  });
});
