// Compares decode settings on one recording: the benchmark an engine change has to pass.
//
//   node --experimental-strip-types native/bench.mjs <model.bin> <audio.wav> <variants.json> [options]
//   node --experimental-strip-types native/bench.mjs --score <transcript.txt …> [--from s --to s] [scoring]
//
// variants.json is { "name": { "ctx": {…}, "opts": {…}, "attempts": […], "prepare": false } }:
// `ctx` is merged over the Transcriber options (model, threads, flashAttn), `opts` over the pinned
// decode settings (language, beamSize, initialPrompt…), `attempts` is how a stretch the first pass lost
// is heard again (redecode.ts; none: a single pass), `listen` to listen to the recording for the
// languages spoken before decoding it (multilingual.ts), `prepare: false` for audio that is already
// prepared, `vad: { model?, …CHUNKING }` to decode the first pass in chunks cut where Silero hears
// pauses (chunks.ts; model defaults to the Silero file pinned with whisper.cpp), with `evidence: true`
// (or EVIDENCE overrides) also hearing again where Silero and whisper disagree (E4c). Every run is its own process, so its peak RSS is its own, and prints one row: decode speed
// (RTF over the whole pipeline: the heaviness), memory, and what the transcript is worth
// (transcript-metrics.ts: words kept, foreign terms, fabricated and looped seconds, seconds recovered
// by the second pass).
//
// Options:
//   --out dir          save each transcript, runs.json and manifest.json (hashes, commit, machine)
//   --clips a-b,c-d    decode only these stretches (seconds or m:ss). The WHOLE recording is prepared
//                      first and the clip cut from it, as the app would hear it; times stay absolute.
//   --offsets 0,1,3    also start every clip this many seconds later: whisper's 30 s windows then fall
//                      elsewhere, and the spread between offsets is the noise a change has to beat
//   --repeat n         run each one n times; the transcript of the first is scored (decoding at
//                      temperature 0 is deterministic), the RTF reported is the median
// Scoring (both modes; reference-score.ts):
//   --ref dir          hand-typed reference, one file per region named MMSS-MMSS.txt (plain text, no
//                      times); a file that is empty or starts with "(" is skipped
//   --terms file       one term per line (acronyms, negations); counted said vs heard per region
//   --ideas file.json  [{ id, label, at: [from, to], all: [[phrase, …], …] }]: the ideas a reader checks
//
// A change is kept only if it beats the offsets' spread on the reference and loses no idea, without RTF
// above 1.3 or peak RSS above 2.2 GB (the engine must stay light on a laptop). See docs/sdlc/STT-1.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, cpus, platform, release, totalmem } from 'node:os';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareAudio } from '../src/audio-filter.ts';
import { LISTEN } from '../src/multilingual.ts';
import { transcribeWithRetry } from '../src/redecode.ts';
import { isFabricated, soundsLikeOutro } from '../src/guard.ts';
import { decodeThreads, WHISPER_DECODE } from '../src/models.ts';
import { parseTranscript, scoreTranscript } from '../src/transcript-metrics.ts';
import { ideasHeard, pooled, scoreRegion, termCounts } from '../src/reference-score.ts';
import { decodeWav } from '../src/wav.ts';
import { planChunks, speechShare, vadSuspects } from '../src/chunks.ts';

const argv = process.argv.slice(2);
const flag = (name) => {
  const at = argv.indexOf(name);
  return at < 0 ? undefined : argv.splice(at, 2)[1];
};
const SILERO = fileURLToPath(
  new URL('./whisper.cpp/models/for-tests-silero-v6.2.0-ggml.bin', import.meta.url),
);
const ADDON =
  process.env.EVIDRA_ADDON ??
  fileURLToPath(new URL('./build/Release/evidra_whisper.node', import.meta.url));

/** "75" or "1:15" → seconds */
const seconds = (text) => text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
const stretch = (text) => {
  const [from, to] = text.split('-').map(seconds);
  return { from, to };
};
/** a reference file's name, "0115-0230" (MMSS-MMSS) → seconds */
const refStretch = (text) => {
  const [from, to] = text.split('-').map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(2)));
  return { from, to };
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

/** The reference, terms and ideas given on the command line (all optional). */
function loadScoring() {
  const refDir = flag('--ref');
  const termsFile = flag('--terms');
  const ideasFile = flag('--ideas');
  const regions = refDir
    ? readdirSync(refDir)
        .filter((f) => /^\d{4}-\d{4}\.txt$/.test(f))
        .map((f) => ({
          ...refStretch(f.slice(0, 9)),
          text: readFileSync(join(refDir, f), 'utf8').trim(),
        }))
        .filter((r) => r.text && !r.text.startsWith('('))
        .toSorted((a, b) => a.from - b.from)
    : [];
  const terms = termsFile
    ? readFileSync(termsFile, 'utf8')
        .split(/\r?\n/)
        .map((t) => t.trim())
        .filter((t) => t && !t.startsWith('#'))
    : [];
  const ideas = ideasFile ? JSON.parse(readFileSync(ideasFile, 'utf8')) : [];
  return { regions, terms, ideas };
}

const mmss = (s) =>
  `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.round(s % 60)).padStart(2, '0')}`;

/** What a transcript is worth against the reference: per region, pooled, terms, ideas. */
function scoreAgainst(lines, { regions, terms, ideas }) {
  const perRegion = regions.map((r) => scoreRegion(r.text, lines, r));
  const termRows = regions.length
    ? terms.map((term) => {
        const counts = regions.map(
          (r) =>
            termCounts(
              r.text,
              lines.filter(
                (l) => (l.start + l.end) / 2 >= r.from - 2 && (l.start + l.end) / 2 <= r.to + 2,
              ),
              [term],
            )[0],
        );
        const sum = (key) => counts.reduce((n, c) => n + c[key], 0);
        return {
          term,
          said: sum('said'),
          right: sum('right'),
          missing: sum('missing'),
          extra: sum('extra'),
        };
      })
    : [];
  return {
    regions: perRegion.map(({ ops, ...r }) => ({
      ...r,
      lost: ops.filter((o) => o.op === 'del').map((o) => o.ref),
    })),
    pooled: regions.length ? pooled(perRegion) : undefined,
    terms: termRows,
    ideas: ideas.length ? ideasHeard(ideas, lines) : [],
  };
}

function printScore(score) {
  if (score.pooled) {
    const p = score.pooled;
    console.log(
      `    WER ${p.wer}% (S ${p.substitutions} D ${p.deletions} I ${p.insertions} / ${p.words} words) · ` +
        score.regions.map((r) => `${mmss(r.from)} ${r.wer}%`).join(' · '),
    );
  }
  if (score.terms.length) {
    const said = score.terms.reduce((n, t) => n + t.said, 0);
    const right = score.terms.reduce((n, t) => n + t.right, 0);
    const missed = score.terms.filter((t) => t.missing).map((t) => `${t.term}−${t.missing}`);
    console.log(
      `    terms ${right}/${said}${missed.length ? ` (missing ${missed.join(', ')})` : ''}`,
    );
  }
  if (score.ideas.length) {
    const lost = score.ideas.filter((i) => !i.heard);
    console.log(
      `    ideas ${score.ideas.length - lost.length}/${score.ideas.length}` +
        (lost.length ? ` · lost: ${lost.map((i) => `${i.id} ${i.label}`).join('; ')}` : ''),
    );
  }
}

const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

if (argv[0] === '--one') {
  // child: decode once, print the transcript then a RESULT line
  const [, model, wav, variantJson, clipJson] = argv;
  const variant = JSON.parse(variantJson);
  const clip = clipJson ? JSON.parse(clipJson) : undefined;
  const { sampleRate, samples: whole } = decodeWav(readFileSync(wav));
  if (sampleRate !== WHISPER_DECODE.sampleRate) throw new Error(`${wav}: ${sampleRate} Hz`);
  // a clip cut from audio that was already prepared must not be prepared twice (variant.prepare: false);
  // a clip of this run is cut after the whole recording is prepared, as the app hears it
  // Silero hears the recording as it was: preparing it lifts room tone to speech level
  const raw = variant.vad ? whole.slice() : undefined;
  if (variant.prepare !== false) prepareAudio(whole);
  const offset = clip ? clip.from : 0;
  const cut = (audio) =>
    clip
      ? audio.slice(
          Math.floor(clip.from * sampleRate),
          Math.min(audio.length, Math.ceil(clip.to * sampleRate)),
        )
      : audio;
  const samples = cut(whole);
  const addon = createRequire(import.meta.url)(ADDON);
  const transcriber = new addon.Transcriber({
    model,
    threads: decodeThreads(availableParallelism()),
    ...variant.ctx,
  });
  // the app's own pipeline: one pass, then a second over the stretches it lost (variant.attempts)
  const started = performance.now();
  let plan;
  let share;
  let evidence;
  let outro = false;
  let vadMs = 0;
  if (variant.vad) {
    // evidence: E4c, Silero's word on where whisper wrote over silence or wrote nothing (chunks.ts)
    // outro: E4d, also hear again every line with a known outro in it, however short
    const { model: vadModel = SILERO, evidence: asked, outro: asOutro, ...chunking } = variant.vad;
    evidence = asked;
    outro = !!asOutro;
    const probs = await addon.speechProbabilities(cut(raw), {
      model: vadModel,
      threads: decodeThreads(availableParallelism()),
    });
    vadMs = performance.now() - started;
    plan = planChunks(probs, samples.length / sampleRate, sampleRate, chunking);
    if (evidence) share = speechShare(probs, sampleRate, chunking.threshold);
    for (const c of plan.chunks)
      console.error(`chunk ${(c.start + offset).toFixed(2)} → ${(c.end + offset).toFixed(2)}`);
  }
  const run = {
    chunks: plan?.chunks,
    // undefined, not false, when off: transcribeWithRetry calls it as suspects?.(heard)
    suspects:
      share || outro
        ? (heard) =>
            [
              ...(share
                ? vadSuspects(heard, plan.chunks, share, evidence === true ? {} : evidence)
                : []),
              ...(outro
                ? heard
                    .filter((h) => soundsLikeOutro(h.text))
                    .map(({ start, end }) => ({ start, end }))
                : []),
            ].map((s) => {
              console.error(
                `suspect ${(s.start + offset).toFixed(2)} → ${(s.end + offset).toFixed(2)}`,
              );
              return s;
            })
        : undefined,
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
  const elapsed = (performance.now() - started) / 1000;
  transcriber.free();
  let sure = 0;
  let spoken = 0;
  for (const s of segments) {
    console.log(`[${(s.start + offset).toFixed(2)} → ${(s.end + offset).toFixed(2)}] ${s.text}`);
    if (!isFabricated(s)) {
      const words = s.text.split(/\s+/).length;
      sure += s.confidence * words;
      spoken += words;
    }
  }
  console.log(
    `RESULT ${JSON.stringify({
      seconds: elapsed,
      audioSeconds: stats.audioSeconds,
      rtf: elapsed / stats.audioSeconds,
      rssMb: Math.round(process.resourceUsage().maxRSS / 1024),
      vadMs: Math.round(vadMs),
      chunks: plan?.chunks.length,
      skipped: plan && Math.round(plan.skipped.reduce((n, g) => n + g.end - g.start, 0)),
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
  const scoring = loadScoring();
  header();
  for (const file of argv.slice(1)) {
    const lines = parseTranscript(readFileSync(file, 'utf8')).filter(
      (l) => l.end > from && l.start < to,
    );
    console.log(
      row(file.split(/[\\/]/).pop().slice(0, 21), undefined, scoreTranscript(lines, isFabricated)),
    );
    printScore(scoreAgainst(lines, scoring));
  }
} else {
  const out = flag('--out');
  const clips = flag('--clips')?.split(',').map(stretch);
  const offsets = (flag('--offsets') ?? '0').split(',').map(Number);
  const repeat = Math.max(1, Number(flag('--repeat') ?? 1));
  const scoring = loadScoring();
  const [model, wav, variantsFile] = argv;
  if (!model || !wav || !variantsFile) {
    console.error(
      'usage: bench.mjs <model.bin> <audio.wav> <variants.json> [--out dir] [--clips …] [--offsets …]',
    );
    process.exit(2);
  }
  const variants = JSON.parse(readFileSync(variantsFile, 'utf8'));
  if (out) {
    mkdirSync(out, { recursive: true });
    const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
    const dirty = spawnSync('git', ['status', '--porcelain', '--', 'packages/stt'], {
      encoding: 'utf8',
    });
    writeFileSync(
      join(out, 'manifest.json'),
      JSON.stringify(
        {
          at: new Date().toISOString(),
          commit: git.stdout.trim(),
          sttChanges: dirty.stdout.trim().split('\n').filter(Boolean),
          node: process.version,
          machine: {
            platform: platform(),
            release: release(),
            cpu: cpus()[0]?.model,
            cores: availableParallelism(),
            memGb: Math.round(totalmem() / 2 ** 30),
          },
          threads: decodeThreads(availableParallelism()),
          decode: WHISPER_DECODE,
          sha256: {
            model: sha256(model),
            wav: sha256(wav),
            ...(existsSync(ADDON) && { addon: sha256(ADDON) }),
          },
          clips,
          offsets,
          repeat,
          variants,
          scoring: {
            regions: scoring.regions.map(({ from, to }) => [from, to]),
            terms: scoring.terms,
            ideas: scoring.ideas.map((i) => i.id),
          },
        },
        null,
        2,
      ),
    );
  }
  const runs = [];
  header();
  for (const [name, variant] of Object.entries(variants)) {
    for (const offset of offsets) {
      const label = offsets.length > 1 ? `${name}@${offset}` : name;
      const pieces = clips?.map((c) => ({ from: c.from + offset, to: c.to })) ?? [
        offset ? { from: offset, to: Infinity } : undefined,
      ];
      let text = '';
      const results = [];
      let failed = false;
      for (const piece of pieces) {
        const timings = [];
        for (let r = 0; r < repeat; r++) {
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
              ...(piece
                ? [
                    JSON.stringify({
                      from: piece.from,
                      to: Number.isFinite(piece.to) ? piece.to : 1e9,
                    }),
                  ]
                : []),
            ],
            { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
          );
          if (child.status !== 0) {
            console.log(
              `${label}: failed (${child.status}) ${child.stderr.trim().split('\n').slice(-4).join(' | ')}`,
            );
            failed = true;
            break;
          }
          const result = JSON.parse(/^RESULT (.*)$/m.exec(child.stdout)?.[1] ?? '{}');
          timings.push(result);
          if (r === 0) text += child.stdout.replace(/^RESULT .*\n?/m, '');
        }
        if (failed) break;
        const first = timings[0];
        results.push({
          ...first,
          seconds: median(timings.map((t) => t.seconds)),
          rssMb: Math.max(...timings.map((t) => t.rssMb)),
        });
      }
      if (failed) continue;
      const audio = results.reduce((n, r) => n + r.audioSeconds, 0);
      const run = {
        rtf: results.reduce((n, r) => n + r.seconds, 0) / audio,
        rssMb: Math.max(...results.map((r) => r.rssMb)),
        language: results[0].language,
        confidence: results.reduce((n, r) => n + r.confidence * r.audioSeconds, 0) / audio,
        recovered: results.reduce((n, r) => n + r.recovered, 0),
        ...(results[0].chunks !== undefined && {
          chunks: results.reduce((n, r) => n + r.chunks, 0),
          skipped: results.reduce((n, r) => n + r.skipped, 0),
          vadSeconds: results.reduce((n, r) => n + r.vadMs, 0) / 1000,
        }),
      };
      const lines = parseTranscript(text);
      const score = scoreTranscript(lines, isFabricated);
      // on clips, only what the clips heard can be scored: an idea or region outside them is not lost
      const inside = ([from, to]) => !clips || pieces.some((p) => p.from <= from && to <= p.to);
      const against = scoreAgainst(lines, {
        ...scoring,
        regions: scoring.regions.filter((r) => inside([r.from, r.to])),
        ideas: scoring.ideas.filter((i) => inside(i.at)),
      });
      console.log(row(label, run, score));
      if (run.chunks !== undefined)
        console.log(
          `    vad ${run.vadSeconds.toFixed(1)} s · ${run.chunks} chunks · ${run.skipped} s left out`,
        );
      printScore(against);
      runs.push({ variant: name, offset, ...run, audioSeconds: audio, score, ...against });
      if (out) {
        writeFileSync(join(out, `${label}.txt`), text);
        writeFileSync(join(out, 'runs.json'), JSON.stringify(runs, null, 2));
      }
    }
  }
}
