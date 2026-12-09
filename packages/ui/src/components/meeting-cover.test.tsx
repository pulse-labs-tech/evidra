import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COVER_COMPOSITIONS, COVER_PALETTES, type CoverStyle, MeetingCover } from './meeting-cover';

const draw = (seed: string, cover?: CoverStyle) =>
  renderToStaticMarkup(<MeetingCover seed={seed} cover={cover} />);

describe('MeetingCover', () => {
  it('draws the same cover for the same meeting, and a different one for another', () => {
    expect(draw('rec-1')).toBe(draw('rec-1'));
    expect(draw('rec-1')).not.toBe(draw('rec-2'));
  });

  it('is automatic when nothing is chosen', () => {
    expect(draw('rec-1', {})).toBe(draw('rec-1'));
  });

  it('draws every composition and palette a person can pick', () => {
    const drawn = new Set<string>();
    for (let composition = 0; composition < COVER_COMPOSITIONS; composition++) {
      drawn.add(draw('rec-1', { composition, palette: 0 }));
    }
    expect(drawn.size).toBe(COVER_COMPOSITIONS);
    const colours = new Set(
      COVER_PALETTES.map((_, palette) => draw('rec-1', { composition: 0, palette })),
    );
    expect(colours.size).toBe(COVER_PALETTES.length);
    // the first palette's background is in the first palette's cover
    expect(draw('rec-1', { composition: 0, palette: 0 })).toContain(COVER_PALETTES[0]!.bg);
  });

  it('keeps what is chosen when it is shuffled, and re-rolls the rest', () => {
    const chosen = { composition: 2, palette: 3 };
    const one = draw('rec-1', { ...chosen, variation: 41 });
    const other = draw('rec-1', { ...chosen, variation: 42 });
    expect(one).not.toBe(other);
    expect(one).toContain(COVER_PALETTES[3]!.bg);
    expect(other).toContain(COVER_PALETTES[3]!.bg);
  });

  it('wraps an index past the end instead of drawing nothing', () => {
    expect(draw('rec-1', { composition: COVER_COMPOSITIONS, palette: COVER_PALETTES.length })).toBe(
      draw('rec-1', { composition: 0, palette: 0 }),
    );
  });
});
