// Ask-with-evidence. The contract every answer must meet: each claim carries
// the meeting and transcript second it rests on, and "not enough evidence" is
// an answer. Two services implement it today:
// - `createTranscriptSearch` (desktop): finds the transcript passages that
//   match the question's words, across real meetings. No model; it says so.
// - `createSampleAskService` (web demo): keyword-matches the sample transcript.
// The AI service (retrieval + model) will implement the same interface.

import type { Meeting, Segment } from './schemas';

export const ASK_SCOPES = ['This meeting', 'Product project', 'Entire workspace'] as const;
export type AskScope = (typeof ASK_SCOPES)[number];

export type AnswerClaim = {
  text: string;
  meetingId: string;
  meetingTitle: string;
  sourceSeconds: number;
  speaker: string;
  /** the transcript passage the claim rests on */
  excerpt: string;
};
export type Answer =
  | { kind: 'evidence'; question: string; scope: AskScope; claims: AnswerClaim[] }
  | { kind: 'uncertain'; question: string; scope: AskScope };

export interface AskService {
  /** 'search': claims are transcript passages; 'sample': the demo's canned answers */
  mode: 'search' | 'sample';
  /** the scopes this service can answer from */
  scopes: readonly AskScope[];
  /** `meetingId` is the open meeting, required for the 'This meeting' scope */
  ask(question: string, scope: AskScope, meetingId?: string): Promise<Answer>;
}

/** What the services read; a WorkspaceRepository satisfies it. */
export type TranscriptSource = {
  listMeetings(): Promise<Meeting[]>;
  listSegments(meetingId: string): Promise<Segment[]>;
};

// Words that carry no topic: Vietnamese function words, pronouns and question
// words, and their English counterparts (meetings mix both).
const STOP_WORDS = new Set(
  (
    'là của và có không được những các cho này đó thì mà với trong một người gì nào sao bao ' +
    'nhiêu khi ai đâu như thế nhé ạ à ơi vậy rồi đã đang sẽ cũng lại về để từ theo nên hay ' +
    'hoặc nhưng vì nếu bị bởi tại trên ở đến tới còn chỉ rất quá lắm mọi mỗi hơn nhất ' +
    'chúng tôi ta mình bạn anh chị em họ nó ông bà cô chú kia ấy đây việc cái làm nói ' +
    'the a an is are was were be been to of and or in on at for with what who whom when ' +
    'where why how which did do does we i you they he she it that this these those about ' +
    'from by as our my your their there any will would should can could have has had me us'
  ).split(' '),
);

/** Lower-case words with their diacritics (NFC), letters and digits only. */
const words = (text: string) =>
  text
    .normalize('NFC')
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
/** Without diacritics, for a weaker match ("ra mat" finds "ra mắt"). */
const fold = (word: string) => word.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

type Passage = { meeting: Meeting; segment: Segment };

/**
 * Scores a passage against the question's topic words: 2 per word found as
 * written, 1 when only its unaccented form matches, and 2 more per pair of
 * adjacent question words found together (Vietnamese words are often two
 * syllables: "ra mắt", "sản phẩm"). Half the topic words must be present.
 */
function score(terms: string[], pairs: string[], segment: Segment) {
  const text = words(segment.text);
  const exact = new Set(text);
  const folded = new Set(text.map(fold));
  let points = 0;
  let found = 0;
  for (const term of terms) {
    if (exact.has(term)) {
      points += 2;
      found++;
    } else if (folded.has(fold(term))) {
      points += 1;
      found++;
    }
  }
  if (found < Math.ceil(terms.length / 2)) return 0;
  const joined = ` ${text.join(' ')} `;
  for (const pair of pairs) if (joined.includes(` ${pair} `)) points += 2;
  return points;
}

/** Transcript search over real meetings: the best passages for the question, cited. */
export function createTranscriptSearch(source: TranscriptSource, limit = 4): AskService {
  return {
    mode: 'search',
    scopes: ['This meeting', 'Entire workspace'],
    async ask(question, scope, meetingId) {
      const all = words(question);
      const terms = [...new Set(all.filter((w) => !STOP_WORDS.has(w)))];
      if (!terms.length) return { kind: 'uncertain', question, scope };
      // adjacent pairs with at least one topic word ("ra mắt", not "khi nào")
      const pairs = all
        .slice(1)
        .flatMap((w, i) =>
          STOP_WORDS.has(w) && STOP_WORDS.has(all[i]!) ? [] : [`${all[i]} ${w}`],
        );

      const meetings = (await source.listMeetings()).filter(
        (m) => scope !== 'This meeting' || m.id === meetingId,
      );
      const passages: (Passage & { points: number })[] = [];
      for (const meeting of meetings) {
        for (const segment of await source.listSegments(meeting.id)) {
          const points = score(terms, pairs, segment);
          if (points > 0) passages.push({ meeting, segment, points });
        }
      }
      if (!passages.length) return { kind: 'uncertain', question, scope };

      const best = passages
        .toSorted(
          (a, b) =>
            b.points - a.points ||
            b.meeting.startedAt.localeCompare(a.meeting.startedAt) ||
            a.segment.startSeconds - b.segment.startSeconds,
        )
        .slice(0, limit);
      return {
        kind: 'evidence',
        question,
        scope,
        claims: best.map(({ meeting, segment }) => ({
          text: segment.text,
          meetingId: meeting.id,
          meetingTitle: meeting.title,
          sourceSeconds: segment.startSeconds,
          speaker: segment.speaker,
          excerpt: segment.text,
        })),
      };
    },
  };
}

const TOPICAL = /decision|launch|next|summar|onboarding|mobile|api/i;
const SAMPLE_MEETING = 'product';

/** The web demo's canned answers over the sample transcript. */
export function createSampleAskService(source: TranscriptSource): AskService {
  return {
    mode: 'sample',
    scopes: ASK_SCOPES,
    async ask(question, scope) {
      const [meetings, segments] = await Promise.all([
        source.listMeetings(),
        source.listSegments(SAMPLE_MEETING),
      ]);
      const meeting = meetings.find((m) => m.id === SAMPLE_MEETING);
      const at = (s: number) => segments.find((x) => x.startSeconds === s);
      const launch = at(154);
      const contract = at(318);
      if (!TOPICAL.test(question) || !meeting || !launch || !contract) {
        return { kind: 'uncertain', question, scope };
      }
      const cite = (segment: Segment, text: string): AnswerClaim => ({
        text,
        meetingId: meeting.id,
        meetingTitle: meeting.title,
        sourceSeconds: segment.startSeconds,
        speaker: segment.speaker,
        excerpt: segment.text,
      });
      return {
        kind: 'evidence',
        question,
        scope,
        claims: [
          cite(
            launch,
            'The team plans to finalize the mobile scope this week and launch on December 10.',
          ),
          cite(contract, 'Minh will prepare the API contract by Friday.'),
        ],
      };
    },
  };
}
