// Stretches the first pass lost, decoded again.
//
// whisper decodes in 30 s windows. When one fails it does not say so: it writes a sentence from
// its training data over the whole window (a video outro, one clause said twice), and the guard
// can only drop that, which leaves a hole where someone was speaking. The same stretch decoded
// again from another start, or in the meeting's other language, usually hears it. Only the lost
// stretches are decoded again (a few per cent of a recording), so the cost is a few per cent of
// the decode time.

// with its extension: native/bench.mjs runs this file under plain Node
import { isFabricated, soundsLikeOutro, type TimedText } from './guard.ts';
import {
  foreignStretches,
  isSpokenIn,
  languageMap,
  LISTEN,
  listenTo,
  stretchRanges,
  type Listen,
  type Listener,
} from './multilingual.ts';

export type Heard = TimedText & { confidence?: number };
/** A stretch of the recording; `language` is the one it is to be heard in, when it is known. */
export type Stretch = { start: number; end: number; language?: string };

/** One more try at a stretch: from `before` seconds earlier, in `language` (the stretch's, else the first pass's). */
export type Attempt = { before: number; language?: string };

/**
 * Decodes a clip of the recording; the times of what it returns are relative to the clip. `stretch`
 * is the lost stretch the clip was cut for, in the times of the whole recording; `onProgress` gets
 * how far the decode of the clip has got, 0–100.
 */
export type DecodeClip = (
  clip: Float32Array,
  language: string | undefined,
  stretch: Stretch,
  onProgress?: (percent: number) => void,
) => Promise<Heard[]>;

const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** A run of this many equal lines is a decoder stuck on one phrase. */
const LOOP_RUN = 3;
/** The same run of this many words twice inside one stretch is a clause said twice by the model. */
const REPEATED_WORDS = 5;
/** A window shorter than this cannot be told apart from a pause. */
const MIN_STRETCH_SECONDS = 4;
/** Two stretches this close are decoded as one. */
const MERGE_GAP_SECONDS = 2;
/** Speech runs at 2–3 words a second; a stretch under this was not transcribed. */
const MIN_WORDS_PER_SECOND = 0.8;

/** Some run of `REPEATED_WORDS` words occurs twice in the text. */
export function repeatsItself(text: string): boolean {
  const words = fold(text).split(' ');
  const seen = new Set<string>();
  for (let i = 0; i + REPEATED_WORDS <= words.length; i++) {
    const run = words.slice(i, i + REPEATED_WORDS).join(' ');
    if (seen.has(run)) return true;
    seen.add(run);
  }
  return false;
}

/**
 * Where the first pass lost the recording: segments the guard drops, runs of one line said over
 * and over, and a long stretch whose text says a clause twice. Sorted and merged.
 */
export function lostStretches(segments: readonly TimedText[]): Stretch[] {
  const found: Stretch[] = [];
  let run: TimedText[] = [];
  const endRun = () => {
    if (run.length >= LOOP_RUN) found.push({ start: run[0]!.start, end: run.at(-1)!.end });
    run = [];
  };
  for (const segment of segments) {
    if (isFabricated(segment)) found.push({ start: segment.start, end: segment.end });
    if (run.length && fold(run[0]!.text) === fold(segment.text)) run.push(segment);
    else {
      endRun();
      run = [segment];
    }
  }
  endRun();

  // consecutive segments that fill one window and repeat themselves
  for (let i = 0; i < segments.length; i++) {
    let end = i;
    while (end + 1 < segments.length && segments[end + 1]!.end - segments[i]!.start <= 31) end++;
    const group = segments.slice(i, end + 1);
    const span = group.at(-1)!.end - group[0]!.start;
    if (span >= 20 && repeatsItself(group.map((s) => s.text).join(' '))) {
      found.push({ start: group[0]!.start, end: group.at(-1)!.end });
    }
  }

  const merged: Stretch[] = [];
  for (const stretch of found.toSorted((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && stretch.start - last.end <= MERGE_GAP_SECONDS)
      last.end = Math.max(last.end, stretch.end);
    else merged.push({ ...stretch });
  }
  return merged.filter((s) => s.end - s.start >= MIN_STRETCH_SECONDS);
}

/** Overlapping stretches as one, sorted. */
function mergeStretches(stretches: readonly Stretch[]): Stretch[] {
  const merged: Stretch[] = [];
  for (const s of stretches.toSorted((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  return merged;
}

/**
 * Heard, and not itself a lost stretch: not invented, not said twice, not nearly empty. A known outro
 * is never what a lost stretch said, however short: the guard drops one only from 10 s, and a second
 * pass that came back with a 7 s "đăng kí cho kênh…" would write it over real speech (STT-1 E8).
 */
export function isHealthy(segments: readonly Heard[], stretch: Stretch): boolean {
  if (!segments.length || segments.some(isFabricated)) return false;
  if (segments.some((s) => soundsLikeOutro(s.text))) return false;
  if (lostStretches(segments).length) return false;
  const words = segments.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0);
  return words / (stretch.end - stretch.start) >= MIN_WORDS_PER_SECOND;
}

/** The mean confidence of a candidate, weighted by its words; 0 when there is none to weigh. */
export function confidenceOf(segments: readonly Heard[]): number {
  let sure = 0;
  let words = 0;
  for (const s of segments) {
    const n = s.text.split(/\s+/).filter(Boolean).length;
    sure += (s.confidence ?? 0) * n;
    words += n;
  }
  return words ? sure / words : 0;
}

/**
 * Decodes each lost stretch again, trying `attempts` in order, and keeps the healthy candidate the
 * decoder was surest of (with `firstHealthy`: the first healthy one, and no more tries). A stretch
 * nothing healthy came back for has no segments (the first pass's stay as they were). The segments
 * are in the times of the whole recording. `onProgress` gets the share of the stretches done (0–1),
 * moving inside a stretch as its decodes do.
 *
 * An attempt in a language of its own is made only where `spokenIn` says the stretch is in that
 * language (asked once per stretch and language): whisper asked for English on Vietnamese speech
 * writes a fluent translation, healthy by every measure here, and a translation is not what was said.
 */
export async function redecode({
  samples,
  sampleRate,
  stretches,
  attempts,
  decode,
  spokenIn,
  firstHealthy = false,
  onProgress = () => {},
  signal,
}: {
  samples: Float32Array;
  sampleRate: number;
  stretches: readonly Stretch[];
  attempts: readonly Attempt[];
  decode: DecodeClip;
  spokenIn?: (stretch: Stretch, language: string) => Promise<boolean>;
  firstHealthy?: boolean;
  onProgress?: (done: number) => void;
  signal?: { aborted: boolean };
}): Promise<{ stretch: Stretch; segments: Heard[] }[]> {
  const seconds = samples.length / sampleRate;
  const result: { stretch: Stretch; segments: Heard[] }[] = [];
  for (const [index, stretch] of stretches.entries()) {
    let best: Heard[] = [];
    let bestConfidence = 0;
    const heardIn = new Map<string, boolean>();
    for (const attempt of attempts) {
      if (signal?.aborted) return result;
      if (attempt.language && spokenIn) {
        if (!heardIn.has(attempt.language))
          heardIn.set(attempt.language, await spokenIn(stretch, attempt.language));
        if (!heardIn.get(attempt.language)) continue;
      }
      const from = Math.max(0, stretch.start - attempt.before);
      const to = Math.min(seconds, stretch.end);
      const clip = samples.subarray(Math.floor(from * sampleRate), Math.ceil(to * sampleRate));
      const heard = (
        await decode(clip, attempt.language ?? stretch.language, stretch, (percent) =>
          onProgress((index + percent / 100) / stretches.length),
        )
      )
        // only what falls in the stretch: the lead-in is there to move the window, not to be kept twice
        .map((s) => ({ ...s, start: s.start + from, end: s.end + from }))
        .filter(
          (s) => (s.start + s.end) / 2 >= stretch.start && (s.start + s.end) / 2 <= stretch.end,
        );
      if (!isHealthy(heard, stretch)) continue;
      const confidence = confidenceOf(heard);
      if (confidence > bestConfidence) {
        best = heard;
        bestConfidence = confidence;
      }
      if (firstHealthy) break;
    }
    result.push({ stretch, segments: best });
    onProgress((index + 1) / stretches.length);
  }
  return result;
}

/** The first pass's segments, with each stretch that came back healthy replaced by what came back. */
export function applyRedecoded<T extends Heard>(
  segments: readonly T[],
  redone: readonly { stretch: Stretch; segments: T[] }[],
): T[] {
  const inside = (s: Heard, { start, end }: Stretch) =>
    (s.start + s.end) / 2 >= start && (s.start + s.end) / 2 <= end;
  const replaced = redone.filter((r) => r.segments.length);
  const kept = segments.filter((s) => !replaced.some(({ stretch }) => inside(s, stretch)));
  return [...kept, ...replaced.flatMap((r) => r.segments)].toSorted((a, b) => a.start - b.start);
}

/**
 * How to hear a lost stretch again, cheapest first: from earlier, so whisper's 30 s windows fall
 * somewhere else; and, when the meeting has a second language, in that language.
 */
export function redecodeAttempts(subLanguage: string): Attempt[] {
  const attempts: Attempt[] = [{ before: 7 }, { before: 15 }];
  if (subLanguage && subLanguage !== 'none') attempts.push({ before: 7, language: subLanguage });
  return attempts;
}

/**
 * How to hear a stretch that is in another language than the recording's: where it begins, so
 * whisper's windows start with the speech, and from earlier only if that does not come back healthy
 * (a stretch is not decoded twice for the sake of a surer candidate: it costs a window each time).
 */
export const FOREIGN_ATTEMPTS: Attempt[] = [{ before: 0 }, { before: 6 }];

/**
 * The first pass, one decode per chunk: times shifted to the recording's, progress over the audio
 * decoded, stats for the whole recording (its length, so an RTF stays comparable with one call).
 * Every chunk is decoded in `options.language`: with `auto` each chunk would detect its own, and the
 * language reported (which the second pass follows) would be the last chunk's, so chunks want a
 * fixed language or `listen` first. Stops between chunks once `signal` is aborted (the addon clears
 * its own abort flag when a decode starts).
 */
async function transcribeChunks<Stats extends { language: string }, Options>(
  engine: {
    transcribe(
      samples: Float32Array,
      options: Options,
      onSegment: (segment: Heard) => void,
      onProgress: (percent: number) => void,
    ): Promise<Stats>;
  },
  samples: Float32Array,
  sampleRate: number,
  chunks: readonly { start: number; end: number }[],
  options: Options,
  onSegment: (segment: Heard) => void,
  onProgress: (percent: number) => void,
  signal?: { aborted: boolean },
): Promise<Stats> {
  const total = chunks.reduce((n, c) => n + c.end - c.start, 0) || 1;
  let done = 0;
  let last: Stats | undefined;
  let decodeMs = 0;
  let segments = 0;
  for (const chunk of chunks) {
    if (signal?.aborted) break;
    const clip = samples.subarray(
      Math.floor(chunk.start * sampleRate),
      Math.min(samples.length, Math.ceil(chunk.end * sampleRate)),
    );
    last = await engine.transcribe(
      clip,
      options,
      (s) => {
        segments++;
        onSegment({ ...s, start: s.start + chunk.start, end: s.end + chunk.start });
      },
      (percent) =>
        onProgress(
          Math.floor(((done + (percent / 100) * (chunk.end - chunk.start)) / total) * 100),
        ),
    );
    decodeMs += (last as { decodeMs?: number }).decodeMs ?? 0;
    done += chunk.end - chunk.start;
  }
  return {
    ...(last ?? ({ language: (options as { language?: string }).language ?? '' } as Stats)),
    segments,
    decodeMs,
    audioSeconds: samples.length / sampleRate,
  } as Stats;
}

/**
 * One pass over the recording, then a second over the stretches it lost. `onRedone` gets what
 * came back before the end, for a caller that streams; the segments returned are the whole
 * transcript: the first pass with each healthy stretch replaced.
 *
 * With `listen` the recording is listened to first (multilingual.ts): the first pass is in the
 * language most of it is in, whatever `options` say, and each stretch in another language is
 * decoded again in that language. `onListen` gets how far the listening has got, 0–100.
 *
 * The second pass is a decode of its own (each try at a stretch costs a window or two of the
 * encoder), so it reports its own progress: `onCheck` gets how far it has got, 0–100, from 0 when
 * it starts; with nothing to hear again it is never called. A lost stretch stops at its first
 * healthy try: trying the others too, for a surer one, made the second pass longer than the first.
 */
export async function transcribeWithRetry<
  Stats extends { language: string },
  Options extends { language: string },
>({
  engine,
  samples,
  sampleRate,
  options,
  attempts,
  listen,
  onSegment = () => {},
  onProgress = () => {},
  onListen = () => {},
  onCheck = () => {},
  onRedone = () => {},
  signal,
  chunks,
  suspects,
}: {
  /**
   * Decode the first pass chunk by chunk (chunks.ts: stretches cut in pauses, the surely silent ones
   * between them left out) instead of in one call. The second pass still hears the whole recording.
   */
  chunks?: readonly { start: number; end: number }[];
  /**
   * More stretches to hear again, from evidence outside the transcript (chunks.ts `vadSuspects`). Unlike
   * what the guard finds, they need no minimum length; a stretch that comes back no better is kept.
   */
  suspects?: (heard: readonly Heard[]) => Stretch[];
  engine: {
    transcribe(
      samples: Float32Array,
      options: Options,
      onSegment: (segment: Heard) => void,
      onProgress: (percent: number) => void,
    ): Promise<Stats>;
  } & Partial<Listener>;
  samples: Float32Array;
  sampleRate: number;
  options: Options;
  attempts: readonly Attempt[];
  /** listen to the recording first; the engine must have `detectLanguages` */
  listen?: Listen;
  onSegment?: (segment: Heard) => void;
  onProgress?: (percent: number) => void;
  onListen?: (percent: number) => void;
  onCheck?: (percent: number) => void;
  onRedone?: (redone: { stretch: Stretch; segments: Heard[] }[]) => void;
  signal?: { aborted: boolean };
}) {
  let language = options.language;
  let runs: ReturnType<typeof languageMap>['runs'] = [];
  if (listen && engine.detectLanguages && !signal?.aborted) {
    const map = languageMap(
      await listenTo({
        engine: engine as Listener,
        samples,
        sampleRate,
        listen,
        onProgress: onListen,
        signal,
      }),
    );
    if (map.main) language = map.main;
    runs = map.runs;
  }

  const heard: Heard[] = [];
  const stats = chunks
    ? await transcribeChunks(
        engine,
        samples,
        sampleRate,
        chunks,
        { ...options, language },
        (segment) => {
          heard.push(segment);
          onSegment(segment);
        },
        onProgress,
        signal,
      )
    : await engine.transcribe(
        samples,
        { ...options, language },
        (segment) => {
          heard.push(segment);
          onSegment(segment);
        },
        onProgress,
      );
  // whisper reports a window as it starts it: the last one's end is said here
  onProgress(100);
  const decode = async (
    clip: Float32Array,
    forLanguage: string | undefined,
    onClip: (percent: number) => void = () => {},
  ) => {
    const clipHeard: Heard[] = [];
    // the language the first pass settled on: "auto" is not asked again for every clip
    await engine.transcribe(
      clip,
      { ...options, language: forLanguage ?? stats.language },
      (segment) => clipHeard.push(segment),
      onClip,
    );
    return clipHeard;
  };
  // a lost stretch is decoded in another language only where that language was heard; with no ear
  // to ask, never (a hole is better than a translation)
  const spokenIn = async (stretch: Stretch, other: string) =>
    other === stats.language ||
    (!!engine.detectLanguages &&
      isSpokenIn(
        await engine.detectLanguages(samples, stretchRanges(stretch), {
          audioCtx: listen?.audioCtx ?? LISTEN.audioCtx,
        }),
        other,
      ));
  // what was spoken in another language is decoded in it; a line the first pass lost inside such a
  // stretch is not decoded a second time
  const foreign = signal?.aborted ? [] : foreignStretches(runs, heard);
  const inForeign = (s: Stretch) =>
    foreign.some((f) => (s.start + s.end) / 2 >= f.start && (s.start + s.end) / 2 <= f.end);
  const lost =
    attempts.length && !signal?.aborted
      ? mergeStretches([...lostStretches(heard), ...(suspects?.(heard) ?? [])]).filter(
          (s) => !inForeign(s),
        )
      : [];

  // the second pass's progress: each stretch an equal share, never going back
  const total = foreign.length + lost.length;
  let checked = -1;
  const check = (done: number, of: number) => (share: number) => {
    const percent = Math.min(100, Math.floor(((done + share * of) / total) * 100));
    if (percent > checked) onCheck((checked = percent));
  };
  if (total) check(0, 0)(0);
  const redone = [
    ...(foreign.length
      ? await redecode({
          samples,
          sampleRate,
          stretches: foreign,
          attempts: FOREIGN_ATTEMPTS,
          firstHealthy: true,
          onProgress: check(0, foreign.length),
          signal,
          decode: (clip, forLanguage, _stretch, onClip) => decode(clip, forLanguage, onClip),
        })
      : []),
    ...(lost.length
      ? await redecode({
          samples,
          sampleRate,
          stretches: lost,
          attempts,
          spokenIn,
          firstHealthy: true,
          onProgress: check(foreign.length, lost.length),
          signal,
          decode: (clip, forLanguage, _stretch, onClip) => decode(clip, forLanguage, onClip),
        })
      : []),
  ];
  if (redone.length && !signal?.aborted) onRedone(redone);
  return { stats, segments: applyRedecoded(heard, redone), redone };
}
