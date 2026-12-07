// Finding what a reader typed in text as it was written: case and diacritics
// are ignored (Vietnamese is often typed without its marks, and "đ" as "d"),
// and every match is reported in the original string's indices, so it can be
// highlighted where it stands.

const MARK = /\p{M}/u;
const MARKS = /\p{M}/gu;

/** One character as search sees it: lowercase, without its marks ("Ộ" → "o", "Đ" → "d"). */
const foldChar = (ch: string) =>
  ch === 'đ' || ch === 'Đ' ? 'd' : ch.normalize('NFD').replace(MARKS, '').toLowerCase();

/** `text` folded for search: lowercase, without diacritics. */
export const foldText = (text: string) => {
  let folded = '';
  for (const ch of text) folded += foldChar(ch);
  return folded;
};

export type TextRange = readonly [start: number, end: number];

/**
 * Where `query` occurs in `text`, ignoring case and diacritics: non-overlapping
 * [start, end) ranges in `text`'s own indices, in order. Surrounding space in
 * the query is ignored; an empty query matches nothing.
 */
export function findMatches(text: string, query: string): TextRange[] {
  const needle = foldText(query.trim());
  if (!needle) return [];
  // the folded text, and for each of its units the source index it came from
  let folded = '';
  const from: number[] = [];
  let index = 0;
  for (const ch of text) {
    const f = foldChar(ch);
    folded += f;
    for (let k = 0; k < f.length; k++) from.push(index);
    index += ch.length;
  }
  const ranges: TextRange[] = [];
  for (
    let at = folded.indexOf(needle);
    at !== -1;
    at = folded.indexOf(needle, at + needle.length)
  ) {
    const start = from[at]!;
    const lastSource = from[at + needle.length - 1]!;
    let end = lastSource + (text.codePointAt(lastSource)! > 0xffff ? 2 : 1);
    // a decomposed letter keeps its marks inside the highlight
    while (end < text.length && MARK.test(text[end]!)) end++;
    ranges.push([start, end]);
  }
  return ranges;
}
