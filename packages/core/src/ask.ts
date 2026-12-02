// Ask-with-evidence. The contract every answer must meet: each claim carries
// the transcript second it rests on, and "not enough evidence" is an answer.
// `createSampleAskService` keyword-matches the sample transcript; the real
// service (retrieval + model) implements the same interface.

import type { Segment } from './schemas';

export const ASK_SCOPES = ['This meeting', 'Product project', 'Entire workspace'] as const;
export type AskScope = (typeof ASK_SCOPES)[number];

export type AnswerClaim = { text: string; sourceSeconds: number };
export type Answer =
  | { kind: 'evidence'; question: string; scope: AskScope; claims: AnswerClaim[] }
  | { kind: 'uncertain'; question: string; scope: AskScope };

export interface AskService {
  ask(question: string, scope: AskScope): Promise<Answer>;
}

const TOPICAL = /decision|launch|next|summar|onboarding|mobile|api/i;

export function createSampleAskService(segments: () => Promise<Segment[]>): AskService {
  return {
    async ask(question, scope) {
      const source = await segments();
      const at = (s: number) => source.find((x) => x.startSeconds === s);
      if (!TOPICAL.test(question) || !at(154) || !at(318)) {
        return { kind: 'uncertain', question, scope };
      }
      return {
        kind: 'evidence',
        question,
        scope,
        claims: [
          {
            text: 'The team plans to finalize the mobile scope this week and launch on December 10.',
            sourceSeconds: 154,
          },
          { text: 'Minh will prepare the API contract by Friday.', sourceSeconds: 318 },
        ],
      };
    },
  };
}
