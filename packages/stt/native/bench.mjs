// Compares decode settings on one recording: the benchmark an engine change has to pass.
//
//   node --experimental-strip-types native/bench.mjs <model.bin> <audio.wav> <variants.json> [--out dir]
//   node --experimental-strip-types native/bench.mjs --score <transcript.txt …> [--from s --to s]
//
// variants.json is { "name": { "ctx": {…}, "opts": {…}, "attempts": […], "prepare": false } }:
// `ctx` is merged over the Transcriber options (model, threads, flashAttn), `opts` over the pinned
// decode settings (language, beamSize, initialPrompt…), `attempts` is how a stretch the first pass lost
// is heard again (redecode.ts; none: a single pass), `listen` to listen to the recording for the
// languages spoken before decoding it (multilingual.ts), `prepare: false` for audio that is already
// prepared. Every variant runs in its own process, so its peak RSS is its own, and prints one row:
// decode speed (RTF over the whole pipeline: the heaviness), memory, and what the transcript is worth
// (transcript-metrics.ts: words kept, foreign terms, fabricated and looped seconds, seconds
// recovered by the second pass). With `--out` each transcript is saved, and `--score` rates saved or
// hand-made transcripts the same way.
//
// A change is kept only if it raises words / foreign terms or lowers fake / loop seconds without
// RTF above 1.3 or peak RSS above 2.2 GB (the engine must stay light on a laptop).

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareAudio } from '../src/audio-filter.ts';
import { LISTEN } from '../src/multilingual.ts';
import { transcribeWithRetry } from '../src/redecode.ts';
import { isFabricated } from '../src/guard.ts';
import { decodeThreads, WHISPER_DECODE } from '../src/models.ts';
import { parseTranscript, scoreTranscript } from '../src/transcript-metrics.ts';
import { decodeWav } from '../src/wav.ts';

const argv = process.argv.slice(2);
const flag = (name) => {
  const at = argv.indexOf(name);
  return at < 0 ? undefined : argv.splice(at, 2)[1];
};

const columns = [
  ['variant', 22],
  ['RTF', 5],
  ['RSS MB', 7],
  ['lang', 5],
  ['conf', 5],
  ['rec s', 6],
  ['lines', 6],
  ['words', 6],
  ['foreign', 8],
  ['fake s', 7],
  ['loop s', 7],
  ['IPTV ok', 8],
  ['IPTV bad', 9],
];
const row = (name, run, score) =>
  [
    name,
    run?.rtf?.toFixed(2) ?? '-',
    run?.rssMb ?? '-',
    run?.language ?? '-',
    run?.confidence?.toFixed(2) ?? '-',
    run?.recovered ?? '-',
    score.lines,
    score.words,
    score.foreignTerms,
    score.fakeSeconds,
    score.loopSeconds,
    score.iptvRight,
    score.iptvWrong,
  ]
    .map((cell, i) => String(cell).padEnd(columns[i][1]))
    .join(' ');
const header = () => {
  console.log(columns.map(([name, width]) => name.padEnd(width)).join(' '));
  console.log(columns.map(([, width]) => '-'.repeat(width - 1)).join(' '));
};

if (argv[0] === '--one') {
  // child: decode once, print the transcript then a RESULT line
  const [, model, wav, variantJson] = argv;
  const variant = JSON.parse(variantJson);
  const { sampleRate, samples } = decodeWav(readFileSync(wav));
  if (sampleRate !== WHISPER_DECODE.sampleRate) throw new Error(`${wav}: ${sampleRate} Hz`);
  // a clip cut from audio that was already prepared must not be prepared twice (variant.prepare: false)
  if (variant.prepare !== false) prepareAudio(samples);
  const addon = createRequire(import.meta.url)(
    process.env.EVIDRA_ADDON ?? './build/Release/evidra_whisper.node',
  );
  const transcriber = new addon.Transcriber({
    model,
    threads: decodeThreads(availableParallelism()),
    ...variant.ctx,
  });
  // the app's own pipeline: one pass, then a second over the stretches it lost (variant.attempts)
  const started = performance.now();
  const run = {
    engine: transcriber,
    samples,
    sampleRate: WHISPER_DECODE.sampleRate,
    options: {
      language: WHISPER_DECODE.language,
      beamSize: WHISPER_DECODE.beamSize,
      maxSegmentChars: WHISPER_DECODE.maxSegmentChars,
      noSpeechThreshold: WHISPER_DECODE.noSpeechThreshold,
      ...variant.opts,
    },
    attempts: variant.attempts ?? [],
    // variant.listen: true (the app's probes) or { length, stride, audioCtx }: listen first (multilingual.ts)
    listen: variant.listen === true ? LISTEN : variant.listen,
  };
  const { stats, segments, redone } = await transcribeWithRetry(run);
  const seconds = (performance.now() - started) / 1000;
  transcriber.free();
  let sure = 0;
  let spoken = 0;
  for (const s of segments) {
    console.log(`[${s.start.toFixed(2)} → ${s.end.toFixed(2)}] ${s.text}`);
    if (!isFabricated(s)) {
      const words = s.text.split(/\s+/).length;
      sure += s.confidence * words;
      spoken += words;
    }
  }
  console.log(
    `RESULT ${JSON.stringify({
      rtf: seconds / stats.audioSeconds,
      rssMb: Math.round(process.resourceUsage().maxRSS / 1024),
      language: stats.language,
      confidence: spoken ? sure / spoken : 0,
      recovered: Math.round(
        redone
          .filter((r) => r.segments.length)
          .reduce((n, r) => n + r.stretch.end - r.stretch.start, 0),
      ),
    })}`,
  );
} else if (argv[0] === '--score') {
  const from = Number(flag('--from') ?? 0);
  const to = Number(flag('--to') ?? Infinity);
  header();
  for (const file of argv.slice(1)) {
    const lines = parseTranscript(readFileSync(file, 'utf8')).filter(
      (l) => l.end > from && l.start < to,
    );
    console.log(
      row(file.split(/[\\/]/).pop().slice(0, 21), undefined, scoreTranscript(lines, isFabricated)),
    );
  }
} else {
  const out = flag('--out');
  const [model, wav, variantsFile] = argv;
  if (!model || !wav || !variantsFile) {
    console.error('usage: bench.mjs <model.bin> <audio.wav> <variants.json> [--out dir]');
    process.exit(2);
  }
  if (out) mkdirSync(out, { recursive: true });
  const variants = JSON.parse(readFileSync(variantsFile, 'utf8'));
  header();
  for (const [name, variant] of Object.entries(variants)) {
    const child = spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings',
        fileURLToPath(import.meta.url),
        '--one',
        model,
        wav,
        JSON.stringify(variant),
      ],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    if (child.status !== 0) {
      console.log(
        `${name}: failed (${child.status}) ${child.stderr.trim().split('\n').slice(-4).join(' | ')}`,
      );
      continue;
    }
    const text = child.stdout;
    const result = JSON.parse(/^RESULT (.*)$/m.exec(text)?.[1] ?? '{}');
    if (out) writeFileSync(join(out, `${name}.txt`), text.replace(/^RESULT .*\n?/m, ''));
    const score = scoreTranscript(parseTranscript(text), isFabricated);
    console.log(row(name, result, score));
  }
}
