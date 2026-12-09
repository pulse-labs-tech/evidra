import { describe, expect, it } from 'vitest';
import { appendNote, noteLine, parseNotes } from './notes';

describe('notes', () => {
  it('reads the moment a line belongs to, and keeps lines without one', () => {
    expect(
      parseNotes(
        '[02:34] Pricing\n\nAsk Lan about the contract\r\n[01:02:05] Bookmark\n[62:05] old',
      ),
    ).toEqual([
      { seconds: 154, text: 'Pricing' },
      { seconds: null, text: 'Ask Lan about the contract' },
      { seconds: 3725, text: 'Bookmark' },
      { seconds: 3725, text: 'old' },
    ]);
  });

  it('does not read a time that is not one', () => {
    expect(parseNotes('[2:3] x\n[00:75] y\n02:34 z')).toEqual([
      { seconds: null, text: '[2:3] x' },
      { seconds: null, text: '[00:75] y' },
      { seconds: null, text: '02:34 z' },
    ]);
  });

  it('writes a note on one line with its time', () => {
    expect(noteLine(154, '  Pricing\n  again ')).toBe('[02:34] Pricing again');
    expect(noteLine(3725, 'Late')).toBe('[01:02:05] Late');
  });

  it('adds a note at the end, on its own line', () => {
    expect(appendNote('', '[00:01] a')).toBe('[00:01] a');
    expect(appendNote('first\n\n', '[00:01] a')).toBe('first\n[00:01] a');
  });
});
