// A meeting in more than one language: which language is spoken where.
//
// whisper decodes a whole recording in one language. Asked for Vietnamese, it writes English
// speech as Vietnamese words (a fluent translation, with the confidence of a correct line); asked
// to detect the language, it decides once, from the first 30 s, and keeps it. So the recording is
// listened to first: the model's own answer to "which language is this?" (one pass of the encoder
// per probe, no text) for a piece of the recording every so often. The language most of it is in
// is the one the recording is decoded in; a run of probes in another language is a stretch to be
// decoded again in that language (redecode.ts), and replaces what the first pass wrote there.
//
// What this hears: a switch that lasts about a probe's length or more. A sentence of another
// language inside a stretch of the main one is left to the main language, which keeps the terms
// said inside a sentence ("IDTV", "OTT") as they were said.

import type { LanguageHeard } from './native';

export type Listen = {
  /** seconds of the recording each probe hears (whisper takes at most 30) */
  length: number;
  /** a probe starts every this many seconds */
  stride: number;
  /** encoder frames per probe, 50 for each second it hears; 0 or absent: whisper's 1500 (30 s) */
  audioCtx?: number;
};

/** A stretch of the recording spoken in a language other than the main one. */
export type SpokenRun = { start: number; end: number; language: string };

/** The frames speech is looked for in. */
const FRAME_SECONDS = 0.5;
/** A frame this loud is sound: prepared audio has a median second at 0.16 (−16 dBFS). */
const SOUND_RMS = 0.03;
/** A piece with less of it than this is not worth a probe: noise gets a language too. */
const MIN_SOUND_SHARE = 0.35;
/** A piece shorter than this is too little to name a language from. */
const MIN_PROBE_SECONDS = 4;
/** An answer under this is whisper unsure which language it hears: it counts for nothing. */
const MIN_PROBABILITY = 0.4;
/**
 * To decode a stretch again in another language whisper has to be surer than that: a wrong call
 * writes good lines over with another language's reading of the same sounds, and a missed switch
 * only leaves the main language's reading (measured on a Vietnamese clip with an English passage:
 * the passage 0.96 for English, the Vietnamese 0.59–0.76 for Vietnamese).
 */
const MIN_FOREIGN_PROBABILITY = 0.6;
/** How many probes go to the addon at once: progress and cancelling happen between batches. */
const BATCH = 6;

/**
 * The pinned probe: 10 s heard every 30 s, with the encoder at a third of its size (500 frames of
 * 1500), so a probe costs a third of a window's encoder pass.
 */
export const LISTEN: Listen = { length: 10, stride: 30, audioCtx: 500 };

/** The share of [from, to) seconds that is sound. */
export function soundShare(
  samples: Float32Array,
  sampleRate: number,
  from: number,
  to: number,
): number {
  const frame = Math.max(1, Math.round(FRAME_SECONDS * sampleRate));
  const first = Math.max(0, Math.floor(from * sampleRate));
  const last = Math.min(samples.length, Math.ceil(to * sampleRate));
  let frames = 0;
  let loud = 0;
  for (let at = first; at + frame <= last; at += frame) {
    let sum = 0;
    for (let i = at; i < at + frame; i++) sum += samples[i]! * samples[i]!;
    frames++;
    if (Math.sqrt(sum / frame) >= SOUND_RMS) loud++;
  }
  return frames ? loud / frames : 0;
}

/** Where to listen: a window every `stride` seconds, the ones with sound in them. */
export function probeRanges(
  samples: Float32Array,
  sampleRate: number,
  { length, stride }: Pick<Listen, 'length' | 'stride'>,
): [number, number][] {
  const seconds = samples.length / sampleRate;
  const ranges: [number, number][] = [];
  for (let from = 0; from + MIN_PROBE_SECONDS <= seconds; from += stride) {
    const to = Math.min(seconds, from + length);
    if (soundShare(samples, sampleRate, from, to) >= MIN_SOUND_SHARE) ranges.push([from, to]);
  }
  return ranges;
}

/**
 * What the probes say: the language most of the recording is in (undefined when no probe was
 * sure), and the runs of probes in any other language. Probes are in time order; a run is
 * consecutive probes in one language, so a probe that was unsure or in the main language ends it.
 */
export function languageMap(probes: readonly LanguageHeard[]): {
  main: string | undefined;
  runs: SpokenRun[];
} {
  const sure = probes.filter((p) => p.probability >= MIN_PROBABILITY);
  const seconds = new Map<string, number>();
  for (const p of sure) seconds.set(p.language, (seconds.get(p.language) ?? 0) + p.end - p.start);
  const main = [...seconds].toSorted((a, b) => b[1] - a[1])[0]?.[0];

  const runs: SpokenRun[] = [];
  let run: SpokenRun | undefined;
  for (const p of probes) {
    if (main && p.language !== main && p.probability >= MIN_FOREIGN_PROBABILITY) {
      if (run && run.language === p.language) run.end = p.end;
      else {
        if (run) runs.push(run);
        run = { start: p.start, end: p.end, language: p.language };
      }
    } else if (run) {
      runs.push(run);
      run = undefined;
    }
  }
  if (run) runs.push(run);
  return { main, runs };
}

/**
 * The runs as stretches of what the first pass wrote: from the start of the first line in a run to
 * the end of the last, so a stretch begins and ends at a pause and not in the middle of a word.
 * Where the first pass wrote nothing the stretch is the run itself.
 */
export function foreignStretches(
  runs: readonly SpokenRun[],
  segments: readonly { start: number; end: number }[],
): SpokenRun[] {
  const stretches: SpokenRun[] = [];
  for (const run of runs) {
    const inside = segments.filter((s) => {
      const middle = (s.start + s.end) / 2;
      return middle >= run.start && middle <= run.end;
    });
    // a first pass that wrote nothing here (a window it lost) leaves the run as it was heard
    stretches.push(
      inside.length
        ? { start: inside[0]!.start, end: inside.at(-1)!.end, language: run.language }
        : { ...run },
    );
  }
  return stretches;
}

/** The part of an engine that listens. */
export type Listener = {
  detectLanguages(
    samples: Float32Array,
    ranges: [number, number][],
    options?: { audioCtx?: number },
  ): Promise<LanguageHeard[]>;
};

/** Listens to the recording at the probes `listen` asks for; `onProgress` gets 0–100. */
export async function listenTo({
  engine,
  samples,
  sampleRate,
  listen,
  onProgress = () => {},
  signal,
}: {
  engine: Listener;
  samples: Float32Array;
  sampleRate: number;
  listen: Listen;
  onProgress?: (percent: number) => void;
  signal?: { aborted: boolean };
}): Promise<LanguageHeard[]> {
  const ranges = probeRanges(samples, sampleRate, listen);
  const heard: LanguageHeard[] = [];
  for (let at = 0; at < ranges.length; at += BATCH) {
    if (signal?.aborted) break;
    const batch = ranges.slice(at, at + BATCH);
    heard.push(...(await engine.detectLanguages(samples, batch, { audioCtx: listen.audioCtx })));
    onProgress(Math.min(100, Math.round(((at + batch.length) / ranges.length) * 100)));
  }
  return heard;
}

/**
 * The probes that hear a stretch: one per `length` seconds of it, the last moved back so it is not
 * too short to name a language from. A stretch shorter than a probe gets one probe of its own size.
 */
export function stretchRanges(
  { start, end }: { start: number; end: number },
  length = LISTEN.length,
): [number, number][] {
  if (end - start <= length) return [[start, end]];
  const ranges: [number, number][] = [];
  for (let from = start; from < end; from += length) {
    const to = Math.min(end, from + length);
    ranges.push(to - from < MIN_PROBE_SECONDS ? [Math.max(start, to - length), to] : [from, to]);
  }
  return ranges;
}

/**
 * Whether `language` is what the probes of a stretch heard: on at least half of the seconds probed,
 * and as sure as a stretch has to be to be decoded in another language. Asked to decode speech in a
 * language it is not in, whisper translates it (Vietnamese speech decoded as English came back as
 * fluent English sentences): a second language is used only where it was heard.
 */
export function isSpokenIn(probes: readonly LanguageHeard[], language: string): boolean {
  let heard = 0;
  let total = 0;
  for (const p of probes) {
    total += p.end - p.start;
    if (p.language === language && p.probability >= MIN_FOREIGN_PROBABILITY)
      heard += p.end - p.start;
  }
  return total > 0 && heard * 2 >= total;
}
