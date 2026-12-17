// Scoring a transcript against what was really said: a hand-typed reference for a few regions of a
// recording (native/bench.mjs --ref). Word error rate alone hides what matters for an evidence tool,
// so the alignment is kept and split into substitutions (heard wrong), deletions (speech lost) and
// insertions (words nobody said: invented text, loops).
//
// Normalisation (SKILL.md "Đo lường"): Unicode NFC, lower case, punctuation dropped, Vietnamese
// diacritics KEPT (they change the word), numbers read as Vietnamese words ("2%" → "hai phần trăm"),
// never the other way round.

import type { TimedText } from './guard.ts';

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

/** 0–999 as Vietnamese words; `full` reads a leading zero hundred ("không trăm") inside a bigger number. */
function readHundreds(n: number, full: boolean): string[] {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const units = n % 10;
  const words: string[] = [];
  if (hundreds || full) words.push(DIGITS[hundreds]!, 'trăm');
  if (tens === 0) {
    if (units && words.length) words.push('linh');
  } else if (tens === 1) words.push('mười');
  else words.push(DIGITS[tens]!, 'mươi');
  if (units === 0) {
    if (!words.length) words.push('không');
  } else if (units === 1 && tens >= 2) words.push('mốt');
  else if (units === 4 && tens >= 2) words.push('tư');
  else if (units === 5 && tens >= 1) words.push('lăm');
  else words.push(DIGITS[units]!);
  return words;
}

const SCALES = ['', 'nghìn', 'triệu', 'tỷ'];

/** A whole number as Vietnamese words; past 999 999 999 999, digit by digit. */
export function readNumber(digits: string): string {
  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value >= 1e12)
    return [...digits].map((d) => DIGITS[Number(d)]).join(' ');
  if (value === 0) return 'không';
  const groups: number[] = [];
  for (let v = value; v > 0; v = Math.floor(v / 1000)) groups.push(v % 1000);
  const words: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const group = groups[i]!;
    if (group === 0) continue;
    words.push(...readHundreds(group, i < groups.length - 1), ...(SCALES[i] ? [SCALES[i]!] : []));
  }
  return words.join(' ');
}

/** Text → the words a WER counts. */
export function normaliseWords(text: string): string[] {
  const spelled = text
    .normalize('NFC')
    .toLowerCase()
    // a decimal: "2,5" / "2.5" → "hai phẩy năm" (a thousands dot, "1.000", is a whole number)
    .replace(
      /(\d+)[.,](\d{1,2})(?!\d)/g,
      (_, a: string, b: string) => ` ${readNumber(a)} phẩy ${readNumber(b)} `,
    )
    .replace(/(\d+)\.(\d{3})(?!\d)/g, '$1$2')
    .replace(/%/g, ' phần trăm ')
    .replace(/\d+/g, (d) => ` ${readNumber(d)} `);
  return spelled
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .normalize('NFC')
    .split(' ')
    .filter(Boolean);
}

export type Op = { op: 'ok' | 'sub' | 'del' | 'ins'; ref?: string; hyp?: string };

export type Alignment = {
  ops: Op[];
  substitutions: number;
  deletions: number;
  insertions: number;
  /** reference tokens */
  length: number;
};

/**
 * Levenshtein alignment of `hyp` to `ref`, with its backtrace. With `freeEnds`, hypothesis tokens
 * before the first reference token and after the last cost nothing (semi-global): a region cut out of
 * a transcript at line boundaries carries a few words of its neighbours, and those are not errors.
 */
export function align<T>(ref: readonly T[], hyp: readonly T[], freeEnds = false): Alignment {
  const n = ref.length;
  const m = hyp.length;
  const width = m + 1;
  const cost = new Uint32Array((n + 1) * width);
  for (let j = 1; j <= m; j++) cost[j] = freeEnds ? 0 : j;
  for (let i = 1; i <= n; i++) {
    cost[i * width] = i;
    for (let j = 1; j <= m; j++) {
      const diagonal = cost[(i - 1) * width + j - 1]! + (ref[i - 1] === hyp[j - 1] ? 0 : 1);
      const up = cost[(i - 1) * width + j]! + 1; // deletion
      const left = cost[i * width + j - 1]! + (freeEnds && i === n ? 0 : 1); // insertion
      cost[i * width + j] = Math.min(diagonal, up, left);
    }
  }
  // Every optimal path has the same cost; among them prefer a match, then an inserted word, then a
  // lost one, and a wrong word last, so "b x c" against "b c" reads as one insertion, not "x" for "b".
  const ops: Op[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const here = cost[i * width + j]!;
    const same = i > 0 && j > 0 && ref[i - 1] === hyp[j - 1];
    if (same && here === cost[(i - 1) * width + j - 1]!) {
      ops.push({ op: 'ok', ref: String(ref[i - 1]), hyp: String(hyp[j - 1]) });
      i--;
      j--;
      continue;
    }
    if (j > 0 && (i === 0 || here === cost[i * width + j - 1]! + (freeEnds && i === n ? 0 : 1))) {
      // a free end is not an insertion: it is outside the region
      if (!(freeEnds && (i === 0 || i === n))) ops.push({ op: 'ins', hyp: String(hyp[j - 1]) });
      j--;
      continue;
    }
    if (i > 0 && (j === 0 || here === cost[(i - 1) * width + j]! + 1)) {
      ops.push({ op: 'del', ref: String(ref[i - 1]) });
      i--;
      continue;
    }
    ops.push({ op: 'sub', ref: String(ref[i - 1]), hyp: String(hyp[j - 1]) });
    i--;
    j--;
  }
  ops.reverse();
  const count = (op: Op['op']) => ops.filter((o) => o.op === op).length;
  return {
    ops,
    substitutions: count('sub'),
    deletions: count('del'),
    insertions: count('ins'),
    length: n,
  };
}

export type RegionScore = {
  from: number;
  to: number;
  words: number;
  substitutions: number;
  deletions: number;
  insertions: number;
  /** errors / reference words, in per cent */
  wer: number;
  /** character errors / reference characters (no spaces), in per cent */
  cer: number;
  ops: Op[];
};

const errors = (a: Pick<Alignment, 'substitutions' | 'deletions' | 'insertions'>) =>
  a.substitutions + a.deletions + a.insertions;
const percent = (part: number, whole: number) =>
  whole ? Math.round((1000 * part) / whole) / 10 : 0;

/**
 * One region of the reference against the transcript: the lines whose middle falls within
 * [from − slack, to + slack] are aligned with free ends, so a line cut at the region's edge is not
 * counted against the transcript.
 */
export function scoreRegion(
  reference: string,
  lines: readonly TimedText[],
  { from, to, slack = 2 }: { from: number; to: number; slack?: number },
): RegionScore {
  const ref = normaliseWords(reference);
  const hyp = lines
    .filter((l) => {
      const middle = (l.start + l.end) / 2;
      return middle >= from - slack && middle <= to + slack;
    })
    .flatMap((l) => normaliseWords(l.text));
  const words = align(ref, hyp, true);
  const characters = align([...ref.join('')], [...hyp.join('')], true);
  return {
    from,
    to,
    words: ref.length,
    substitutions: words.substitutions,
    deletions: words.deletions,
    insertions: words.insertions,
    wer: percent(errors(words), ref.length),
    cer: percent(errors(characters), characters.length),
    ops: words.ops,
  };
}

/** Regions added up: errors over all reference words. */
export function pooled(regions: readonly RegionScore[]) {
  const sum = (key: 'words' | 'substitutions' | 'deletions' | 'insertions') =>
    regions.reduce((n, r) => n + r[key], 0);
  const words = sum('words');
  const wrong = sum('substitutions') + sum('deletions') + sum('insertions');
  return {
    words,
    substitutions: sum('substitutions'),
    deletions: sum('deletions'),
    insertions: sum('insertions'),
    errors: wrong,
    wer: percent(wrong, words),
  };
}

/**
 * How often each term of `terms` (an acronym, a negation: "không") the reference says is heard in
 * the same region: right = min(said, heard); missing = said − right; extra = heard − right.
 */
export function termCounts(
  reference: string,
  heard: readonly TimedText[],
  terms: readonly string[],
) {
  const ref = normaliseWords(reference);
  const hyp = heard.flatMap((l) => normaliseWords(l.text));
  return terms.map((term) => {
    const words = normaliseWords(term);
    const count = (tokens: string[]) => {
      let n = 0;
      for (let i = 0; i + words.length <= tokens.length; i++)
        if (words.every((w, k) => tokens[i + k] === w)) n++;
      return n;
    };
    const said = count(ref);
    const got = count(hyp);
    const right = Math.min(said, got);
    return { term, said, right, missing: said - right, extra: got - right };
  });
}

/** One idea of the meeting, as a reader checks it: every group has one of its phrases near `at`. */
export type Idea = { id: string; label: string; at: [number, number]; all: string[][] };

const fold = (text: string) =>
  normaliseWords(text)
    .join(' ')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .normalize('NFC');

/** The ideas a transcript still carries: each group of phrases matched (accents ignored) inside `at`. */
export function ideasHeard(ideas: readonly Idea[], lines: readonly TimedText[]) {
  return ideas.map((idea) => {
    const text = ` ${fold(
      lines
        .filter((l) => l.end >= idea.at[0] && l.start <= idea.at[1])
        .map((l) => l.text)
        .join(' '),
    )} `;
    const missing = idea.all.filter((group) => !group.some((p) => text.includes(` ${fold(p)} `)));
    return { id: idea.id, label: idea.label, heard: missing.length === 0, missing };
  });
}
