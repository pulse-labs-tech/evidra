// Whisper's own segments reach us cut into lines of at most `maxChars` characters (max_len, split on
// a word), so that a line is a precise place to jump to in the recording. The cut does not look at
// the sentence: "…đã hoàn thành, truyền thị và hiển" / "thị và xin OTT thì em mới…" splits a word
// pair across two lines, and a transcript read top to bottom stumbles on it.
//
// A line is joined back to the one before only when that one was cut by us, not by whisper: its next
// word would not have fitted, nothing separates them (no pause, no full stop), and the follower goes
// straight on in lower case. Lines whisper itself set apart stay apart, and no line grows past two
// cuts' worth, so jumping to a line stays nearly as precise. Not a word is changed.

import type { TimedText } from './guard';

/** A pause longer than this between two lines means whisper heard them apart. */
const MAX_GAP_SECONDS = 0.05;

const firstWord = (text: string) => text.split(/\s+/, 1)[0] ?? '';

/** The follower carries on the sentence: it starts with a lower-case letter. */
const goesOn = (text: string) => /^\p{Ll}/u.test(text);

/** The line ends a sentence (or a question, or trails off). */
const ends = (text: string) => /[.?!…]["”’)]*$/u.test(text);

export function joinCutLines(lines: readonly TimedText[], maxChars: number): TimedText[] {
  const joined: TimedText[] = [];
  // the length of the last piece of the current line, as whisper's cut made it
  let piece = 0;
  for (const raw of lines) {
    const line = { start: raw.start, end: raw.end, text: raw.text.trim() };
    const last = joined.at(-1);
    const cut =
      last !== undefined &&
      line.text !== '' &&
      piece + 1 + firstWord(line.text).length > maxChars &&
      line.start - last.end <= MAX_GAP_SECONDS &&
      !ends(last.text) &&
      goesOn(line.text) &&
      last.text.length + 1 + line.text.length <= maxChars * 2;
    if (cut) {
      last.text = `${last.text} ${line.text}`;
      last.end = line.end;
    } else joined.push(line);
    piece = line.text.length;
  }
  return joined;
}
