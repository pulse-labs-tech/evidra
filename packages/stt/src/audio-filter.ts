// Audio preparation before the decoder (Evidra Voice, large-v3-turbo-vi): a zero-phase
// high shelf that lifts the consonant band, then loudness normalisation with a
// soft clip. Both work in place on 16 kHz mono float32 and need no native code.
//
//   shelf:     0 dB up to 1 kHz, a ramp that is linear in dB up to +12 dB at 2 kHz,
//              flat above. Applied in the frequency domain (overlap-save), so the
//              phase is untouched and timestamps do not move.
//   normalise: the median of the per-second RMS goes to -16 dBFS (the median, so
//              pauses and shouting do not decide the gain), then tanh(x·g) with
//              1 dB of headroom: peaks round off instead of clipping.

const SAMPLE_RATE = 16_000;
const BLOCK = 65_536; // FFT size
const CONTEXT = 2_048; // samples of context each side that overlap-save discards
const HOP = BLOCK - 2 * CONTEXT;

/** Gain in dB of the shelf at `hz`. */
export const shelfGainDb = (hz: number, topDb = 12): number =>
  hz <= 1000 ? 0 : hz >= 2000 ? topDb : (topDb * (hz - 1000)) / 1000;

type Fft = (re: Float64Array, im: Float64Array, inverse: boolean) => void;

function createFft(n: number): Fft {
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((-2 * Math.PI * i) / n);
    sin[i] = Math.sin((-2 * Math.PI * i) / n);
  }
  const bits = Math.log2(n);
  const reverse = new Uint32Array(n);
  for (let i = 1; i < n; i++) reverse[i] = (reverse[i >> 1]! >> 1) | ((i & 1) << (bits - 1));

  return (re, im, inverse) => {
    if (inverse) for (let i = 0; i < n; i++) im[i] = -im[i]!;
    for (let i = 0; i < n; i++) {
      const j = reverse[i]!;
      if (i < j) {
        const r = re[i]!;
        re[i] = re[j]!;
        re[j] = r;
        const m = im[i]!;
        im[i] = im[j]!;
        im[j] = m;
      }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1;
      const step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0, w = 0; k < half; k++, w += step) {
          const u = i + k;
          const v = u + half;
          const tr = re[v]! * cos[w]! - im[v]! * sin[w]!;
          const ti = re[v]! * sin[w]! + im[v]! * cos[w]!;
          re[v] = re[u]! - tr;
          im[v] = im[u]! - ti;
          re[u] = re[u]! + tr;
          im[u] = im[u]! + ti;
        }
      }
    }
    if (inverse) {
      for (let i = 0; i < n; i++) {
        re[i] = re[i]! / n;
        im[i] = -im[i]! / n;
      }
    }
  };
}

/** Zero-phase high shelf, in place. */
export function applyShelf(samples: Float32Array, sampleRate = SAMPLE_RATE, topDb = 12): void {
  const length = samples.length;
  if (length === 0) return;
  const fft = createFft(BLOCK);
  const gain = new Float64Array(BLOCK / 2 + 1);
  for (let k = 0; k <= BLOCK / 2; k++) {
    gain[k] = 10 ** (shelfGainDb((k * sampleRate) / BLOCK, topDb) / 20);
  }
  const re = new Float64Array(BLOCK);
  const im = new Float64Array(BLOCK);
  // Writing a block overwrites the start of the next one's input: keep the
  // original samples of that overlap (the next block's leading 2·CONTEXT).
  const carry = new Float32Array(2 * CONTEXT);
  let carryFrom = Number.NaN;

  for (let start = -CONTEXT; start < length; start += HOP) {
    for (let i = 0; i < BLOCK; i++) {
      const at = start + i;
      re[i] =
        at < 0 || at >= length
          ? 0
          : at < carryFrom + carry.length && at >= carryFrom
            ? carry[at - carryFrom]!
            : samples[at]!;
      im[i] = 0;
    }
    // original input of the next block's overlap, before this block overwrites it
    carryFrom = start + HOP;
    for (let i = 0; i < carry.length; i++) carry[i] = re[HOP + i]!;

    fft(re, im, false);
    for (let k = 0; k <= BLOCK / 2; k++) {
      re[k] = re[k]! * gain[k]!;
      im[k] = im[k]! * gain[k]!;
      if (k > 0 && k < BLOCK / 2) {
        re[BLOCK - k] = re[BLOCK - k]! * gain[k]!;
        im[BLOCK - k] = im[BLOCK - k]! * gain[k]!;
      }
    }
    fft(re, im, true);
    for (let i = CONTEXT; i < BLOCK - CONTEXT; i++) {
      const at = start + i;
      if (at >= 0 && at < length) samples[at] = re[i]!;
    }
  }
}

/** Median of the per-second RMS (the whole clip when it is under a second). */
export function medianRms(samples: Float32Array, sampleRate = SAMPLE_RATE): number {
  const seconds = Math.floor(samples.length / sampleRate);
  const blocks = Math.max(1, seconds);
  const size = seconds === 0 ? samples.length : sampleRate;
  if (size === 0) return 0;
  const rms = new Float64Array(blocks);
  for (let b = 0; b < blocks; b++) {
    let sum = 0;
    for (let i = b * size; i < (b + 1) * size; i++) sum += samples[i]! * samples[i]!;
    rms[b] = Math.sqrt(sum / size);
  }
  rms.sort();
  return rms[Math.floor(blocks / 2)]!;
}

export type NormaliseResult = {
  /** linear gain applied before the soft clip; 1 when the audio is silent */
  gain: number;
  medianDbfs: number;
};

/** Median-RMS loudness to `targetDb` dBFS, then tanh soft clip with `headroomDb` of headroom. */
export function normalise(
  samples: Float32Array,
  sampleRate = SAMPLE_RATE,
  targetDb = -16,
  headroomDb = -1,
): NormaliseResult {
  const median = medianRms(samples, sampleRate);
  // below -100 dBFS there is nothing to bring up, only noise floor and rounding
  if (median < 1e-5) return { gain: 1, medianDbfs: Number.NEGATIVE_INFINITY };
  const gain = 10 ** (targetDb / 20) / median;
  const head = 10 ** (headroomDb / 20);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh(samples[i]! * gain) * head;
  return { gain, medianDbfs: 20 * Math.log10(median) };
}

/** shelf then normalise, in place. */
export function prepareAudio(samples: Float32Array, sampleRate = SAMPLE_RATE): NormaliseResult {
  applyShelf(samples, sampleRate);
  return normalise(samples, sampleRate);
}
