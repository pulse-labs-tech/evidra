// Whisper large-v3 sometimes fills a stretch it cannot decode with a sentence it
// saw in its training data (video outros: "like, share and subscribe…"). The
// text never occurred in the recording, so it must not reach a transcript.
// A segment is dropped only when all three hold, so a person who really says
// "đăng ký kênh" in a normal sentence is kept:
//   - the text is a known outro line,
//   - it spans 10 s or more,
//   - it is sparse: under one word per second (speech runs at 2–3).

export type TimedText = { start: number; end: number; text: string };

const OUTRO_PHRASES = [
  'dang ky kenh',
  'subscribe',
  'ghien mi go',
  'like share',
  'video hap dan',
  'bo lo nhung video',
  'hen gap lai cac ban',
  'cam on cac ban da xem',
  'video tiep theo',
  // the same invented lines in the other languages meetings are held in (a Whisper habit, not a
  // Vietnamese one): each is a whole outro, never a phrase a speaker uses in passing
  'thanks for watching',
  'thank you for watching',
  'see you in the next video',
  'amara org',
  'suscribete',
  'gracias por ver',
  'abonnez vous',
  'merci d avoir regarde',
  'untertitel',
  'vielen dank fur das zuschauen',
];

const MIN_SPAN_SECONDS = 10;
const MAX_WORDS_PER_SECOND = 1;

/** lower case, no Vietnamese diacritics, punctuation as spaces */
const fold = (text: string): string =>
  text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * The text has a known invented outro in it, whatever its length. Not enough to drop a first-pass line
 * (a short line may be real speech that happens to say "đăng ký"), only to refuse a second pass's
 * answer (redecode.ts `isHealthy`).
 */
export const soundsLikeOutro = (text: string): boolean => {
  const folded = fold(text);
  return OUTRO_PHRASES.some((phrase) => folded.includes(phrase));
};

export function isFabricated(segment: TimedText): boolean {
  const span = segment.end - segment.start;
  if (span < MIN_SPAN_SECONDS) return false;
  const folded = fold(segment.text);
  if (!OUTRO_PHRASES.some((phrase) => folded.includes(phrase))) return false;
  const words = folded === '' ? 0 : folded.split(' ').length;
  return words / span < MAX_WORDS_PER_SECOND;
}

export function dropFabricated<T extends TimedText>(
  segments: readonly T[],
): { kept: T[]; suppressed: T[] } {
  const kept: T[] = [];
  const suppressed: T[] = [];
  for (const segment of segments) (isFabricated(segment) ? suppressed : kept).push(segment);
  return { kept, suppressed };
}

/** Seconds of the recording the dropped segments covered. */
export const suppressedSeconds = (suppressed: readonly TimedText[]): number =>
  suppressed.reduce((n, s) => n + Math.max(0, s.end - s.start), 0);
