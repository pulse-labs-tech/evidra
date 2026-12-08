import { describe, expect, it } from 'vitest';
import { dropFabricated, isFabricated, suppressedSeconds } from './guard';

const seg = (start: number, end: number, text: string) => ({ start, end, text });

describe('isFabricated', () => {
  it('drops the outro lines whisper invents over a whole window', () => {
    expect(
      isFabricated(
        seg(
          185.18,
          215.16,
          'Hãy subscribe cho kênh Ghiền Mì Gõ Để không bỏ lỡ những video hấp dẫn',
        ),
      ),
    ).toBe(true);
    expect(
      isFabricated(
        seg(
          0,
          29.98,
          'Các bạn có thể nhớ like, share và đăng ký kênh để ủng hộ kênh của mình nhé.',
        ),
      ),
    ).toBe(true);
  });

  it('keeps a person who really says it in a normal sentence', () => {
    expect(isFabricated(seg(10, 14, 'Mình có đăng ký kênh đó rồi nhé.'))).toBe(false);
  });

  it('keeps long, dense speech even when it mentions a channel', () => {
    const text = Array.from({ length: 40 }, () => 'đăng ký kênh').join(' ');
    expect(isFabricated(seg(0, 30, text))).toBe(false);
  });

  it('keeps long sparse text that is not an outro', () => {
    expect(isFabricated(seg(0, 30, 'Đường 29 đây.'))).toBe(false);
  });
});

describe('dropFabricated', () => {
  it('splits the segments and totals the suppressed time', () => {
    const real = seg(0, 5, 'Vậy cái lúc mà xét đóng bát.');
    const fake = seg(5, 35, 'Hãy subscribe cho kênh Ghiền Mì Gõ');
    const { kept, suppressed } = dropFabricated([real, fake]);
    expect(kept).toEqual([real]);
    expect(suppressed).toEqual([fake]);
    expect(suppressedSeconds(suppressed)).toBe(30);
  });
});
