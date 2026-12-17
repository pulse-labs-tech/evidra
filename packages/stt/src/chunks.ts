// Where to cut a recording into decode chunks, from Silero's speech probabilities (addon
// speechProbabilities). Experiment E4b of docs/sdlc/STT-1, not the app's default yet.
//
// whisper.cpp's own VAD (whisper_full with `vad`) drops the pauses and glues the speech back together:
// a 30 s window is then made of cut-out pieces with no silence between sentences, and on the reference
// meeting it lost 21 % of the words (more windows decoded into invented text, which the guard drops).
// Here nothing is glued: a chunk is one stretch of the recording as it was, pauses included, and only
// what lies BETWEEN chunks is left out, when it is long and surely silent. Each chunk is decoded on its
// own (the decode carries no text from one window to the next anyway, `n_max_text_ctx` 0), its times
// shifted by where it starts, so no mapping table is needed.

/** Samples per probability: Silero's 32 ms frame at 16 kHz. */
export const VAD_FRAME = 512;

export const CHUNKING = {
  /** a frame at or above this is speech (Silero's default is 0.5; lower keeps quiet speech) */
  threshold: 0.35,
  /** seconds of context kept around each stretch of speech */
  padSeconds: 0.4,
  /** a pause shorter than this is never left out */
  minSkipSeconds: 2,
  /** ...and neither is one where any frame reaches this: something may have been said */
  skipMaxProbability: 0.2,
  /** a chunk is at most this long (whisper hears 30 s at a time) */
  maxChunkSeconds: 28,
  /** when a stretch is cut, not before this far into the chunk */
  minChunkSeconds: 10,
  /**
   * a chunk shorter than this is widened into the silence around it: whisper.cpp before v1.9.3 reads
   * past the buffer on very short audio (#3956), and a lone word decodes better with some room
   */
  minDecodeSeconds: 2,
};

export type Span = { start: number; end: number };
export type ChunkPlan = {
  chunks: Span[];
  /** stretches left out, surely silent */
  skipped: Span[];
};

/**
 * Chunks covering every stretch that may hold speech. `probs` has one value per `VAD_FRAME` samples
 * of a recording `seconds` long.
 */
export function planChunks(
  probs: ArrayLike<number>,
  seconds: number,
  sampleRate = 16_000,
  options: Partial<typeof CHUNKING> = {},
): ChunkPlan {
  const o = { ...CHUNKING, ...options };
  const frame = VAD_FRAME / sampleRate;
  const n = probs.length;
  if (!n || seconds <= 0) return { chunks: [], skipped: [] };

  // 1. stretches of speech, padded
  const speech: Span[] = [];
  for (let i = 0; i < n;) {
    if (probs[i]! < o.threshold) {
      i++;
      continue;
    }
    let j = i;
    while (j < n && probs[j]! >= o.threshold) j++;
    const start = Math.max(0, i * frame - o.padSeconds);
    const end = Math.min(seconds, j * frame + o.padSeconds);
    const last = speech.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else speech.push({ start, end });
    i = j;
  }
  if (!speech.length) return { chunks: [], skipped: [{ start: 0, end: seconds }] };

  // 2. a gap is left out only when long and surely silent; otherwise it stays with its neighbours
  const maxIn = (from: number, to: number) => {
    let max = 0;
    for (let k = Math.floor(from / frame); k < Math.min(n, Math.ceil(to / frame)); k++)
      max = Math.max(max, probs[k]!);
    return max;
  };
  const gaps: Span[] = [
    { start: 0, end: speech[0]!.start },
    ...speech.slice(1).map((s, k) => ({ start: speech[k]!.end, end: s.start })),
    { start: speech.at(-1)!.end, end: seconds },
  ];
  const skippable = gaps.filter(
    (g) => g.end - g.start >= o.minSkipSeconds && maxIn(g.start, g.end) < o.skipMaxProbability,
  );
  const regions: Span[] = [];
  let from = 0;
  for (const g of skippable) {
    if (g.start > from) regions.push({ start: from, end: g.start });
    from = g.end;
  }
  if (from < seconds) regions.push({ start: from, end: seconds });

  // 3. a region longer than a chunk is cut in its quietest stretch
  const pieces: Span[] = [];
  for (const region of regions) {
    let start = region.start;
    while (region.end - start > o.maxChunkSeconds) {
      pieces.push({
        start,
        end: (start = quietestCut(
          probs,
          frame,
          start + o.minChunkSeconds,
          start + o.maxChunkSeconds,
          o.threshold,
        )),
      });
    }
    pieces.push({ start, end: region.end });
  }

  // 4. neighbouring pieces share a chunk while it stays within whisper's window: every chunk costs a
  // pass of the encoder however short it is, and a pause inside a chunk is heard as it was
  const chunks: Span[] = [];
  for (const piece of pieces) {
    const last = chunks.at(-1);
    if (last && piece.end - last.start <= o.maxChunkSeconds) last.end = piece.end;
    else chunks.push({ ...piece });
  }
  chunks.forEach((c, k) => {
    const short = o.minDecodeSeconds - (c.end - c.start);
    if (short <= 0) return;
    const after = Math.min(seconds, chunks[k + 1]?.start ?? seconds);
    c.end = Math.min(after, c.end + short / 2);
    const before = Math.max(0, chunks[k - 1]?.end ?? 0);
    c.start = Math.max(before, c.end - o.minDecodeSeconds);
    c.end = Math.min(after, Math.max(c.end, c.start + o.minDecodeSeconds));
  });
  const skipped = skippable.filter((g) => !chunks.some((c) => c.start < g.end && g.start < c.end));
  return { chunks, skipped };
}

/**
 * Where to cut between `from` and `to`: the middle of the longest run of frames under `threshold`,
 * else the frame where speech is least likely.
 */
function quietestCut(
  probs: ArrayLike<number>,
  frame: number,
  from: number,
  to: number,
  threshold: number,
): number {
  const a = Math.floor(from / frame);
  const b = Math.min(probs.length, Math.floor(to / frame));
  let best = -1;
  let bestLength = 0;
  for (let i = a; i < b;) {
    if (probs[i]! >= threshold) {
      i++;
      continue;
    }
    let j = i;
    while (j < b && probs[j]! < threshold) j++;
    if (j - i > bestLength) {
      bestLength = j - i;
      best = Math.floor((i + j) / 2);
    }
    i = j;
  }
  if (best < 0) {
    best = a;
    for (let i = a; i < b; i++) if (probs[i]! < probs[best]!) best = i;
  }
  return Math.min(to, Math.max(from, best * frame));
}

/**
 * The share of `[start, end]` Silero heard as speech (0–1), from the same probabilities the chunks
 * were planned from.
 */
export function speechShare(
  probs: ArrayLike<number>,
  sampleRate = 16_000,
  threshold = CHUNKING.threshold,
): (start: number, end: number) => number {
  const frame = VAD_FRAME / sampleRate;
  return (start, end) => {
    const a = Math.max(0, Math.floor(start / frame));
    const b = Math.min(probs.length, Math.ceil(end / frame));
    if (b <= a) return 0;
    let speech = 0;
    for (let i = a; i < b; i++) if (probs[i]! >= threshold) speech++;
    return speech / (b - a);
  };
}

export const EVIDENCE = {
  /** a line this much over silence was probably not said there */
  silentLine: 0.8,
  /** a chunk with at least this much speech... */
  minSpeechSeconds: 3,
  /** ...should come back with at least this many words per second of it */
  wordsPerSpeechSecond: 0.5,
};

/**
 * Experiment E4c: where Silero and whisper disagree, hear the stretch again (redecode.ts). A line
 * written over what Silero heard as silence, and a chunk Silero heard speech in that came back empty
 * or nearly so. Nothing is deleted on this evidence: a stretch that comes back no better keeps the
 * first pass's text.
 */
export function vadSuspects(
  segments: readonly { start: number; end: number; text: string }[],
  chunks: readonly Span[],
  share: (start: number, end: number) => number,
  options: Partial<typeof EVIDENCE> = {},
): Span[] {
  const o = { ...EVIDENCE, ...options };
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
  const found: Span[] = [];
  for (const s of segments)
    if (s.end > s.start && words(s.text) && 1 - share(s.start, s.end) >= o.silentLine)
      found.push({ start: s.start, end: s.end });
  for (const c of chunks) {
    const speech = share(c.start, c.end) * (c.end - c.start);
    if (speech < o.minSpeechSeconds) continue;
    const said = segments
      .filter((s) => (s.start + s.end) / 2 >= c.start && (s.start + s.end) / 2 <= c.end)
      .reduce((n, s) => n + words(s.text), 0);
    if (said < o.wordsPerSpeechSecond * speech) found.push({ start: c.start, end: c.end });
  }
  const merged: Span[] = [];
  for (const s of found.toSorted((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  return merged;
}
