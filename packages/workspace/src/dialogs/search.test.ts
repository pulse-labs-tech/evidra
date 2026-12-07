import type { Meeting } from '@evidra/core';
import { describe, expect, it } from 'vitest';
import { matchesMeeting } from './search';

const meeting = { title: 'Họp nhóm', tag: 'Recorded', participants: ['Minh'] } as Meeting;
const vi = (tag: string) => (tag === 'Recorded' ? 'Ghi âm' : tag);
const en = (tag: string) => tag;

describe('matchesMeeting', () => {
  it('finds a meeting by the tag as the reader sees it', () => {
    expect(matchesMeeting(meeting, 'ghi âm', vi)).toBe(true);
    expect(matchesMeeting(meeting, 'recorded', en)).toBe(true);
  });

  it('does not match a stored id the screen never shows', () => {
    expect(matchesMeeting(meeting, 'recorded', vi)).toBe(false);
  });

  it('finds by title and participant, ignoring case and surrounding space', () => {
    expect(matchesMeeting(meeting, ' HỌP ', vi)).toBe(true);
    expect(matchesMeeting(meeting, 'minh', vi)).toBe(true);
    expect(matchesMeeting(meeting, 'zzz', vi)).toBe(false);
  });
});
