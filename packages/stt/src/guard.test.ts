import { describe, expect, it } from 'vitest';
import { dropFabricated, isFabricated, soundsLikeOutro, suppressedSeconds } from './guard';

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

  it('drops the same invented outros in English, Spanish, French and German', () => {
    const outros = [
      'Thanks for watching, and please like and subscribe to the channel.',
      'Subtitles by the Amara.org community',
      'Suscríbete al canal y gracias por ver el vídeo.',
      'Abonnez-vous à la chaîne, merci d’avoir regardé cette vidéo.',
      'Untertitel der Amara.org-Community',
    ];
    // the ones that were kept, so a failure names them
    expect(outros.filter((text) => !isFabricated(seg(0, 29.98, text)))).toEqual([]);
  });

  it('keeps a person who really says it in a normal sentence', () => {
    expect(isFabricated(seg(10, 14, 'Thanks for watching the demo with me.'))).toBe(false);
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

describe('soundsLikeOutro', () => {
  it('knows an invented outro however short, and not ordinary speech', () => {
    expect(
      soundsLikeOutro('Các bạn hãy đăng kí cho kênh lalaschool Để không bỏ lỡ những video hấp dẫn'),
    ).toBe(true);
    expect(soundsLikeOutro('Hãy subscribe cho kênh Ghiền Mì Gõ')).toBe(true);
    expect(soundsLikeOutro('Anh ấy sẽ cho thông báo khi bấm lưu')).toBe(false);
    expect(
      isFabricated({
        start: 658,
        end: 665.84,
        text: 'Các bạn hãy đăng kí cho kênh lalaschool Để không bỏ lỡ những video hấp dẫn',
      }),
    ).toBe(false);
  });
});
