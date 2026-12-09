// A meeting in two languages: the language is heard per stretch of the recording, not once.
//
// whisper decodes a whole call in one language. Asked for Vietnamese, it writes English speech as
// Vietnamese words ("Và vậy, các người Mỹ, hỏi không…"); asked to detect the language, it decides
// once from the first 30 s and keeps it. So the recording is cut into pieces of at most 30 s at the
// quietest moment near the end of each (a pause, not the middle of a word), and each piece is
// decoded with `auto`: whisper detects the language on the encoder pass it needs anyway, so a
// piece costs what it cost inside one long pass. A piece heard in a language the meeting did not
// name, or one the decoder was not sure of, is decoded again in the main language, and the surer
// of the two stays. The stretches the guard drops are decoded again as before (redecode.ts), in the
// language of the piece they fall in.

// with its extension: native/bench.mjs runs this file under plain Node
import {
  applyRedecoded,
  confidenceOf,
  lostStretches,
  redecode,
  type Attempt,
  type Heard,
  type Stretch,
} from './redecode.ts';

export type Chunk = { start: number; end: number };
export type SpokenIn = Chunk & { language: string };

/** whisper's window: a piece is never longer */
const MAX_CHUNK_SECONDS = 30;
/** the cut is looked for from here on: a piece shorter than this wastes a window */
const MIN_CHUNK_SECONDS = 15;
const FRAME_SECONDS = 0.02;
/** the quietest stretch this long is where a piece ends */
const PAUSE_SECONDS = 0.3;
/** a piece heard in the other language needs at least this much certainty to stay in it */
const OTHER_LANGUAGE_MIN_CONFIDENCE = 0.6;

/**
 * The recording cut into pieces of 15–30 s, each ending at the quietest 0.3 s in its last 15 s.
 * A recording that is silent all through is cut every 30 s. Covers the whole recording.
 */
export function splitAtPauses(samples: Float32Array, sampleRate: number): Chunk[] {
  const seconds = samples.length / sampleRate;
  if (seconds <= MAX_CHUNK_SECONDS) return [{ start: 0, end: seconds }];

  const frame = Math.max(1, Math.round(FRAME_SECONDS * sampleRate));
  const frames = Math.floor(samples.length / frame);
  // running sums of the energy of each frame: the energy of any stretch is two lookups
  const sums = new Float64Array(frames + 1);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = f * frame; i < (f + 1) * frame; i++) sum += samples[i]! * samples[i]!;
    sums[f + 1] = sums[f]! + sum;
  }
  const frameSeconds = frame / sampleRate;
  const pause = Math.max(1, Math.round(PAUSE_SECONDS / frameSeconds));

  const chunks: Chunk[] = [];
  let from = 0; // frame
  while ((frames - from) * frameSeconds > MAX_CHUNK_SECONDS) {
    const first = from + Math.round(MIN_CHUNK_SECONDS / frameSeconds);
    const last = from + Math.floor(MAX_CHUNK_SECONDS / frameSeconds) - pause;
    let cut = last;
    let quietest = Infinity;
    for (let f = first; f <= last; f++) {
      const energy = sums[f + pause]! - sums[f]!;
      // later wins a tie: a silent recording is cut as late as allowed
      if (energy <= quietest) {
        quietest = energy;
        cut = f + Math.floor(pause / 2);
      }
    }
    chunks.push({ start: from * frameSeconds, end: cut * frameSeconds });
    from = cut;
  }
  chunks.push({ start: from * frameSeconds, end: seconds });
  return chunks;
}

type Stats = { language: string; audioSeconds: number; decodeMs: number; segments?: number };
type Engine<Options> = {
  transcribe(
    samples: Float32Array,
    options: Options,
    onSegment: (segment: Heard) => void,
    onProgress: (percent: number) => void,
  ): Promise<Stats>;
};

/**
 * The recording decoded piece by piece, each in the language it is spoken in (one of `main`,
 * `sub`; anything else is heard again in `main`), then the lost stretches decoded again.
 * `onSegment` gets a piece's segments when the piece is settled; `stats.language` is the language
 * most of the recording is in and `spokenIn` says which language each stretch was heard in.
 */
export async function transcribeMultilingual<Options extends { language: string }>({
  engine,
  samples,
  sampleRate,
  options,
  main,
  sub,
  attempts,
  onSegment = () => {},
  onProgress = () => {},
  onRedone = () => {},
  signal,
}: {
  engine: Engine<Options>;
  samples: Float32Array;
  sampleRate: number;
  options: Options;
  main: string;
  /** the meeting's other language; none or '' when it has only one */
  sub: string;
  attempts: readonly Attempt[];
  onSegment?: (segment: Heard) => void;
  onProgress?: (percent: number) => void;
  onRedone?: (redone: { stretch: Stretch; segments: Heard[] }[]) => void;
  signal?: { aborted: boolean };
}) {
  const named = new Set([main, ...(sub && sub !== 'none' ? [sub] : [])]);
  const chunks = splitAtPauses(samples, sampleRate);
  const total = samples.length / sampleRate || 1;
  const piece = (chunk: Chunk) =>
    samples.subarray(Math.floor(chunk.start * sampleRate), Math.ceil(chunk.end * sampleRate));

  const decode = async (
    clip: Float32Array,
    language: string,
    onPercent: (percent: number) => void = () => {},
  ) => {
    const heard: Heard[] = [];
    const stats = await engine.transcribe(
      clip,
      { ...options, language },
      (segment) => heard.push(segment),
      onPercent,
    );
    return { heard, language: stats.language || language, decodeMs: stats.decodeMs };
  };

  const heard: Heard[] = [];
  const spokenIn: SpokenIn[] = [];
  let decodeMs = 0;
  let done = 0; // seconds settled
  for (const chunk of chunks) {
    if (signal?.aborted) break;
    const length = chunk.end - chunk.start;
    let pick = await decode(piece(chunk), 'auto', (percent) =>
      onProgress(Math.min(100, ((done + (length * percent) / 100) / total) * 100)),
    );
    decodeMs += pick.decodeMs;
    if (pick.language !== main) {
      const sure = confidenceOf(pick.heard);
      if (!named.has(pick.language) || sure < OTHER_LANGUAGE_MIN_CONFIDENCE) {
        const again = await decode(piece(chunk), main);
        decodeMs += again.decodeMs;
        if (!pick.heard.length || confidenceOf(again.heard) >= sure) pick = again;
      }
    }
    for (const segment of pick.heard) {
      const shifted = {
        ...segment,
        start: segment.start + chunk.start,
        end: segment.end + chunk.start,
      };
      heard.push(shifted);
      onSegment(shifted);
    }
    if (pick.heard.length) {
      const last = spokenIn.at(-1);
      if (last && last.language === pick.language && last.end === chunk.start) last.end = chunk.end;
      else spokenIn.push({ ...chunk, language: pick.language });
    }
    done += length;
    onProgress(Math.min(100, (done / total) * 100));
  }

  const languageAt = (seconds: number) =>
    spokenIn.find((s) => seconds >= s.start && seconds <= s.end)?.language ?? main;
  const stretches = attempts.length && !signal?.aborted ? lostStretches(heard) : [];
  const redone = stretches.length
    ? await redecode({
        samples,
        sampleRate,
        stretches,
        attempts,
        signal,
        decode: async (clip, language, stretch) =>
          (await decode(clip, language ?? languageAt(stretch.start))).heard,
      })
    : [];
  if (redone.length && !signal?.aborted) onRedone(redone);

  const seconds = new Map<string, number>();
  for (const s of spokenIn)
    seconds.set(s.language, (seconds.get(s.language) ?? 0) + s.end - s.start);
  const language = [...seconds].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? main;
  const segments = applyRedecoded(heard, redone).map((s, index) => ({ ...s, index }));
  return {
    stats: {
      segments: segments.length,
      audioSeconds: total,
      decodeMs,
      language,
    },
    segments,
    redone,
    spokenIn,
  };
}
