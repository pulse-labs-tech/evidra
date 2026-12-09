// What a transcript is scored on when the engine's settings are compared (native/bench.mjs). There is
// no hand-typed reference for any recording, so no WER: these are the figures that can be counted
// the same way on every run and that a reader of the transcript feels.
//   words         spoken words kept, a repeated line counted once (more is better while the others hold)
//   foreignTerms  tokens that are not Vietnamese: acronyms and English words (ID, OTT, episode);
//                 a Vietnamese meeting is full of them and a weak decoder writes them phonetically
//   fakeSeconds   stretches filled with a line the model invented (guard.ts)
//   loopSeconds   the same line repeated back to back (a decoder stuck on one phrase)
//   iptv          right / wrong spellings of the one acronym the reference recording says often

import type { TimedText } from './guard';

export type TranscriptLine = TimedText;

/** One timed line of a transcript from `smoke.mjs` ("[1.00 → 4.50] text", "DROP " in front of a dropped one). */
const TIMED = /^(?:DROP )?\[(\d+(?:\.\d+)?) → (\d+(?:\.\d+)?)\]\s*(.*)$/;
/** One line of a transcript that has only start times ("[08:26] text"); a line ends where the next begins. */
const CLOCK = /^\[(?:(\d+):)?(\d+):(\d+)\]\s*(.*)$/;

export function parseTranscript(text: string): TranscriptLine[] {
  const lines: TranscriptLine[] = [];
  const starts: number[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const timed = raw.match(TIMED);
    if (timed) {
      lines.push({ start: Number(timed[1]), end: Number(timed[2]), text: timed[3]!.trim() });
      continue;
    }
    const clock = raw.match(CLOCK);
    if (clock) {
      const start = Number(clock[1] ?? 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
      lines.push({ start, end: start, text: clock[4]!.trim() });
      starts.push(lines.length - 1);
    }
  }
  // clock lines have no end: it is the start of the next line (the last one gets 3 s)
  for (const [i, at] of starts.entries()) {
    const line = lines[at]!;
    line.end = lines[starts[i + 1] ?? -1]?.start ?? line.start + 3;
  }
  return lines;
}

const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

/**
 * A syllable Vietnamese could write without a mark on it: an optional initial, 1–3 vowels, an
 * optional final (c ch m n ng nh p t). English words and acronyms almost never fit (ID, OTT,
 * chapter, item, link), so a token made of ASCII letters that does not fit is a foreign term.
 */
const VIETNAMESE_SYLLABLE =
  /^(?:ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdghklmnprstvx])?[aeiouy]{1,3}(?:ch|ng|nh|[cmnpt])?$/;

export const isForeignTerm = (token: string) =>
  /^[A-Za-z]{2,}$/.test(token) && !VIETNAMESE_SYLLABLE.test(token.toLowerCase());

/** Edit distance, for the spellings of one acronym. */
function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length]!;
}

export type TranscriptScore = {
  lines: number;
  words: number;
  foreignTerms: number;
  fakeLines: number;
  fakeSeconds: number;
  loopSeconds: number;
  iptvRight: number;
  iptvWrong: number;
};

/**
 * `isFake` is the guard's `isFabricated`, passed in so this file imports nothing at run time (the
 * bench script runs it under plain Node, which does not resolve extension-less imports).
 */
export function scoreTranscript(
  lines: readonly TranscriptLine[],
  isFake: (line: TranscriptLine) => boolean,
  acronym = 'iptv',
): TranscriptScore {
  const kept = lines.filter((l) => l.text && !isFake(l));
  const fake = lines.filter((l) => l.text && isFake(l));

  // a line that says what the previous one said, again, is a loop: the time of every repeat counts,
  // and its words do not (a decoder stuck on a phrase must not look like a more talkative one)
  let loopSeconds = 0;
  let previous = '';
  const heard: TranscriptLine[] = [];
  for (const line of kept) {
    const text = fold(line.text);
    if (text && text === previous) loopSeconds += Math.max(0, line.end - line.start);
    else heard.push(line);
    previous = text;
  }

  const tokens = heard.flatMap((l) => l.text.split(/[^\p{L}\p{N}]+/u).filter(Boolean));
  let iptvRight = 0;
  let iptvWrong = 0;
  for (const token of tokens.map((t) => t.toLowerCase())) {
    if (token === acronym) iptvRight++;
    else if (/^[a-z]+$/.test(token) && Math.abs(token.length - acronym.length) <= 1) {
      if (distance(token, acronym) <= 1) iptvWrong++;
    }
  }
  return {
    lines: heard.length,
    words: heard.reduce((n, l) => n + wordsOf(l.text).length, 0),
    foreignTerms: tokens.filter(isForeignTerm).length,
    fakeLines: fake.length,
    fakeSeconds: Math.round(fake.reduce((n, l) => n + (l.end - l.start), 0)),
    loopSeconds: Math.round(loopSeconds * 10) / 10,
    iptvRight,
    iptvWrong,
  };
}
