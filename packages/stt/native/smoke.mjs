// Runs the built addon outside Electron: the "try it on the CLI first" check.
//
//   node --experimental-strip-types native/smoke.mjs <model.bin> <a.wav> [b.wav …]
//
// The WAVs (16 kHz) are joined with 2 s of silence between them, prepared the
// way the app does (shelf + loudness), decoded with the pinned settings; prints
// each segment, the segments the guard drops, then load / decode time and the
// real-time factor.

import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createRequire } from 'node:module';
import { prepareAudio } from '../src/audio-filter.ts';
import { isFabricated } from '../src/guard.ts';
import { decodeThreads, WHISPER_DECODE } from '../src/models.ts';
import { decodeWav } from '../src/wav.ts';

const [model, ...wavs] = process.argv.slice(2);
if (!model || !wavs.length) {
  console.error('usage: smoke.mjs <model.bin> <a.wav> [b.wav …]');
  process.exit(2);
}

const gap = new Float32Array(2 * WHISPER_DECODE.sampleRate);
const parts = wavs.flatMap((file, i) => {
  const { sampleRate, samples } = decodeWav(readFileSync(file));
  if (sampleRate !== WHISPER_DECODE.sampleRate) throw new Error(`${file}: ${sampleRate} Hz`);
  return i ? [gap, samples] : [samples];
});
const audio = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
parts.reduce((at, p) => (audio.set(p, at), at + p.length), 0);

const prepared = prepareAudio(audio);
console.log(`median ${prepared.medianDbfs.toFixed(1)} dBFS → gain ${prepared.gain.toFixed(2)}×`);

// EVIDRA_ADDON=<path> compares another build (e.g. native/build-omp)
const addon = createRequire(import.meta.url)(
  process.env.EVIDRA_ADDON ?? './build/Release/evidra_whisper.node',
);
const threads = decodeThreads(availableParallelism());
console.log(`whisper.cpp ${addon.whisperVersion} · ${threads} threads`);
console.log(addon.systemInfo);

const t0 = performance.now();
// experiments: EVIDRA_CTX / EVIDRA_OPTS are JSON merged over the pinned settings
const transcriber = new addon.Transcriber({
  model,
  threads,
  ...JSON.parse(process.env.EVIDRA_CTX ?? '{}'),
});
const loadMs = performance.now() - t0;

let dropped = 0;
let words = 0;
let kept = 0;
const stats = await transcriber.transcribe(
  audio,
  {
    language: WHISPER_DECODE.language,
    beamSize: WHISPER_DECODE.beamSize,
    maxSegmentChars: WHISPER_DECODE.maxSegmentChars,
    noSpeechThreshold: WHISPER_DECODE.noSpeechThreshold,
    ...JSON.parse(process.env.EVIDRA_OPTS ?? '{}'),
  },
  (s) => {
    const fake = isFabricated(s);
    if (fake) dropped += s.end - s.start;
    else {
      kept++;
      words += s.text.split(/\s+/).length;
    }
    console.log(`${fake ? 'DROP ' : ''}[${s.start.toFixed(2)} → ${s.end.toFixed(2)}] ${s.text}`);
  },
  (percent) => process.stderr.write(`\r${percent}%`),
);
transcriber.free();

const seconds = (ms) => (ms / 1000).toFixed(1);
const rtf = stats.decodeMs / 1000 / stats.audioSeconds;
console.log(
  `\naudio ${stats.audioSeconds.toFixed(1)} s · load ${seconds(loadMs)} s · decode ${seconds(stats.decodeMs)} s · ` +
    `${kept} segments, ${words} words kept, ${dropped.toFixed(0)} s dropped · RTF ${rtf.toFixed(2)} ` +
    `· peak RSS ${(process.resourceUsage().maxRSS / 1024).toFixed(0)} MB`,
);
