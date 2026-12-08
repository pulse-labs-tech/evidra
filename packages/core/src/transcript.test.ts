import { describe, expect, it } from 'vitest';
import {
  isOnDeviceMeeting,
  recordedMeeting,
  segmentAt,
  transcriptSegments,
  UNIDENTIFIED_SPEAKER,
} from './transcript';

describe('segmentAt', () => {
  const segments = [0, 28, 56, 84].map((startSeconds) => ({ startSeconds }));

  it('finds the last segment to start at or before the playhead', () => {
    expect(segmentAt(segments, 0)).toBe(0);
    expect(segmentAt(segments, 27)).toBe(0);
    expect(segmentAt(segments, 28)).toBe(1);
    expect(segmentAt(segments, 83.9)).toBe(2);
    expect(segmentAt(segments, 3600)).toBe(3);
  });

  it('is -1 before the first segment and for an empty transcript', () => {
    expect(segmentAt([{ startSeconds: 5 }], 4)).toBe(-1);
    expect(segmentAt([], 10)).toBe(-1);
  });
});

describe('transcriptSegments', () => {
  it('keeps span times, floors the citation second, drops empty text', () => {
    const segments = transcriptSegments('m1', [
      { start: 18.58, end: 26.79, text: ' điện thoại vệ tinh ' },
      { start: 0.66, end: 14.31, text: 'một số loài động vật' },
      { start: 15.2, end: 15.9, text: '  ' },
    ]);
    expect(segments).toEqual([
      {
        meetingId: 'm1',
        speaker: UNIDENTIFIED_SPEAKER,
        startSeconds: 0,
        endSeconds: 14.31,
        text: 'một số loài động vật',
      },
      {
        meetingId: 'm1',
        speaker: UNIDENTIFIED_SPEAKER,
        startSeconds: 18,
        endSeconds: 26.79,
        text: 'điện thoại vệ tinh',
      },
    ]);
  });

  it('joins spans that start in the same second, so keys and citations stay unique', () => {
    const segments = transcriptSegments('m1', [
      { start: 3.1, end: 3.6, text: 'vâng' },
      { start: 3.9, end: 8, text: 'chúng ta bắt đầu' },
    ]);
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({
      startSeconds: 3,
      endSeconds: 8,
      text: 'vâng chúng ta bắt đầu',
    });
  });
});

describe('recordedMeeting', () => {
  it('names untitled recordings and rounds the duration up to a minute', () => {
    const meeting = recordedMeeting({
      id: 'm1',
      title: '  ',
      untitled: 'Cuộc họp chưa đặt tên',
      startedAt: new Date('2026-12-03T02:00:00.000Z'),
      audioSeconds: 12,
    });
    expect(meeting).toMatchObject({
      title: 'Cuộc họp chưa đặt tên',
      durationMinutes: 1,
      startedAt: '2026-12-03T02:00:00.000Z',
      participants: [],
    });
  });

  it('tags uploads apart from recordings; both are on-device meetings', () => {
    const base = {
      id: 'm2',
      title: 'Họp',
      untitled: 'Untitled meeting',
      startedAt: new Date(),
      audioSeconds: 90,
    };
    const upload = recordedMeeting({ ...base, source: 'upload' });
    expect(upload.tag).toBe('Uploaded');
    expect(isOnDeviceMeeting(upload)).toBe(true);
    expect(isOnDeviceMeeting(recordedMeeting(base))).toBe(true);
    expect(isOnDeviceMeeting({ ...upload, tag: 'Product' })).toBe(false);
  });
});
