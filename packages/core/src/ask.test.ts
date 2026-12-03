import { describe, expect, it } from 'vitest';
import { createSampleAskService, createTranscriptSearch, type TranscriptSource } from './ask';
import { createSampleWorkspace } from './sample';
import type { Meeting, Segment } from './schemas';

const NOW = new Date('2026-12-02T10:00:00');

const meeting = (id: string, startedAt: string): Meeting => ({
  id,
  title: `Họp ${id}`,
  tag: 'Recorded',
  startedAt,
  durationMinutes: 5,
  participants: [],
  shared: false,
});
const line = (meetingId: string, startSeconds: number, text: string): Segment => ({
  meetingId,
  speaker: 'Speaker',
  startSeconds,
  text,
});

const source = (meetings: Meeting[], segments: Segment[]): TranscriptSource => ({
  listMeetings: async () => meetings,
  listSegments: async (id) => segments.filter((s) => s.meetingId === id),
});

const workspace = source(
  [meeting('a', '2026-12-01T09:00:00.000Z'), meeting('b', '2026-12-02T09:00:00.000Z')],
  [
    line('a', 3, 'Chúng ta sẽ ra mắt sản phẩm mới vào ngày mười tháng mười hai.'),
    line('a', 40, 'Bên thiết kế cần thêm một tuần để hoàn thiện giao diện.'),
    line('a', 75, 'Ngân sách quảng cáo tăng gấp đôi trong quý này.'),
    line('b', 12, 'Anh Minh chuẩn bị hợp đồng API trước thứ sáu.'),
    line('b', 30, 'Sản phẩm này chưa có ngày ra mắt chính thức.'),
  ],
);

describe('transcript search', () => {
  const search = createTranscriptSearch(workspace);

  it('cites the passages that match, best first, across meetings', async () => {
    const answer = await search.ask('Khi nào ra mắt sản phẩm?', 'Entire workspace');
    expect(answer.kind).toBe('evidence');
    if (answer.kind !== 'evidence') return;
    // "ra mắt sản phẩm" in that order beats the same words apart
    expect(answer.claims.map((c) => [c.meetingId, c.sourceSeconds])).toEqual([
      ['a', 3],
      ['b', 30],
    ]);
    expect(answer.claims[1]).toMatchObject({
      meetingTitle: 'Họp b',
      speaker: 'Speaker',
      excerpt: 'Sản phẩm này chưa có ngày ra mắt chính thức.',
    });
  });

  it('matches words typed without diacritics, below exact matches', async () => {
    const answer = await search.ask('ngan sach quang cao', 'Entire workspace');
    expect(answer).toMatchObject({
      kind: 'evidence',
      claims: [{ meetingId: 'a', sourceSeconds: 75 }],
    });
  });

  it('keeps to the open meeting for "This meeting"', async () => {
    const answer = await search.ask('ra mắt sản phẩm', 'This meeting', 'a');
    expect(answer.kind === 'evidence' && answer.claims.map((c) => c.meetingId)).toEqual(['a']);
  });

  it('says when nothing in the transcripts supports an answer', async () => {
    expect((await search.ask('Ai thắng trận bóng đá?', 'Entire workspace')).kind).toBe('uncertain');
    // only function words: nothing to look for
    expect((await search.ask('Khi nào thì sao?', 'Entire workspace')).kind).toBe('uncertain');
  });
});

describe('sample ask service', () => {
  const doc = createSampleWorkspace(NOW);
  const sample = createSampleAskService(source(doc.meetings, doc.segments));

  it('answers topical questions with cited claims', async () => {
    const answer = await sample.ask('What decisions were made?', 'This meeting');
    expect(answer).toMatchObject({
      kind: 'evidence',
      claims: [
        { meetingId: 'product', sourceSeconds: 154 },
        { meetingId: 'product', sourceSeconds: 318 },
      ],
    });
  });

  it('says when there is not enough evidence', async () => {
    const answer = await sample.ask('Who won the match?', 'Entire workspace');
    expect(answer.kind).toBe('uncertain');
  });
});
