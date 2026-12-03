// Runs the built addon outside Electron: the "try it on the CLI first" check.
//
//   node --experimental-strip-types native/smoke.mjs <model.bin> <vad.bin> <a.wav> [b.wav …]
//
// The WAVs (16 kHz) are joined with 2 s of silence between them, so the output
// shows VAD timestamps; prints each segment, then load / VAD / decode time and
// the real-time factor.

import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createRequire } from 'node:module';
import { decodeThreads, PHOWHISPER_DECODE } from '../src/models.ts';
import { decodeWav } from '../src/wav.ts';

const [model, vadModel, ...wavs] = process.argv.slice(2);
if (!model || !vadModel || !wavs.length) {
  console.error('usage: smoke.mjs <model.bin> <vad.bin> <a.wav> [b.wav …]');
  process.exit(2);
}

const gap = new Float32Array(2 * PHOWHISPER_DECODE.sampleRate);
const parts = wavs.flatMap((file, i) => {
  const { sampleRate, samples } = decodeWav(readFileSync(file));
  if (sampleRate !== PHOWHISPER_DECODE.sampleRate) throw new Error(`${file}: ${sampleRate} Hz`);
  return i ? [gap, samples] : [samples];
});
const audio = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
parts.reduce((at, p) => (audio.set(p, at), at + p.length), 0);

// EVIDRA_ADDON=<path> compares another build (e.g. native/build-omp)
const addon = createRequire(import.meta.url)(
  process.env.EVIDRA_ADDON ?? './build/Release/evidra_whisper.node',
);
const threads = decodeThreads(availableParallelism());
console.log(`whisper.cpp ${addon.whisperVersion} · ${threads} threads`);
console.log(addon.systemInfo);

const t0 = performance.now();
const transcriber = new addon.Transcriber({ model, vadModel, threads });
const loadMs = performance.now() - t0;

const stats = await transcriber.transcribe(
  audio,
  { language: PHOWHISPER_DECODE.language, ...PHOWHISPER_DECODE.vad },
  (s) => console.log(`[${s.start.toFixed(2)} → ${s.end.toFixed(2)}] ${s.text}`),
);
transcriber.free();

const seconds = (ms) => (ms / 1000).toFixed(1);
const rtf = (stats.vadMs + stats.decodeMs) / 1000 / stats.audioSeconds;
console.log(
  `audio ${stats.audioSeconds.toFixed(1)} s · load ${seconds(loadMs)} s · VAD ${seconds(stats.vadMs)} s · ` +
    `decode ${seconds(stats.decodeMs)} s · ${stats.segments} segments · RTF ${rtf.toFixed(2)} ` +
    `(skill: 0.89 on a 6-core i5-10400) · peak RSS ${(process.resourceUsage().maxRSS / 1024).toFixed(0)} MB`,
);
