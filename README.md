<img src="apps/web/public/favicon.svg" alt="Evidra" width="64" height="64" />

# Evidra

Meeting intelligence with the evidence behind every answer: capture a meeting with consent,
get a cited transcript, summary and action items, and ask questions whose every claim links back
to the moment it was said.

One codebase, three surfaces:

| App              | Stack                                                                   | Run                                |
| ---------------- | ----------------------------------------------------------------------- | ---------------------------------- |
| `apps/web`       | Vite 8 SPA · TanStack Router                                            | `pnpm dev` → http://localhost:5173 |
| `apps/desktop`   | Electron 45 · electron-vite · on-device multilingual STT (Evidra Voice) | `pnpm dev:desktop`                 |
| `apps/extension` | WXT · Manifest V3 (Chrome, Firefox)                                     | `pnpm dev:extension`               |

## Getting started

```sh
corepack enable          # once: provides the pinned pnpm
pnpm install
pnpm dev                 # web
pnpm check               # lint · format · typecheck · test · build (what CI runs)
```

Node ≥ 22.12 (see `.node-version`). If Electron's binary is missing after install, run
`node node_modules/electron/install.js` in `apps/desktop` (pnpm only runs allow-listed install
scripts, see `pnpm-workspace.yaml`).

## Layout

```
apps/
  web/         browser app: mounts the workspace with browser history
  desktop/     Electron: main (app:// protocol, CSP, IPC), sandboxed preload, renderer
  extension/   WXT popup: meeting-tab detection, consent, capture
packages/
  core/        domain: Zod schemas, repository seam, ask-with-evidence, export, formatting
  ui/          design system: tokens (styles.css) and components ported from ns-ui
  i18n/        locale store (English, Vietnamese): detection, preference, typed messages
  workspace/   the meeting workspace: routes, screens, dialogs, TanStack Query hooks,
               XState capture machine — shared by web and desktop
  stt/         on-device speech-to-text (Node only): pinned models, verified download,
               the whisper.cpp v1.9.1 N-API addon (native/)
```

## Architecture

- **Data** goes through `WorkspaceRepository` (`packages/core`). Today it is
  `createLocalRepository` (local storage, Zod-validated). Every host starts with an empty workspace (sample data an older version stored is removed). The API client will implement the same interface. Screens read it through TanStack Query
  (`packages/workspace/src/data/queries.ts`); route loaders prefetch with the same options.
- **Navigation state lives in the URL**: `/meetings/:id?tab=transcript&t=154&from=overview`
  reopens the exact cited moment. Search params are validated with Zod.
- **Capture** is an XState machine (`idle → recording ⇄ paused → processing → ready | failed`).
  Hosts plug in a recorder and the processor: the web app has none (it says the desktop app is needed); desktop records audio (or reads an uploaded file) and transcribes it on device.
- **Platform seam**: `WorkspacePlatform` (save file, speech model, recorder, processor,
  recordings). Web downloads a blob; desktop opens a native save dialog over IPC. Nothing is simulated:
  what is not connected is hidden or says so.
- **Notifications** (`platform.notifier`, desktop only: the web app starts nothing that runs long):
  a system notification when a transcript is ready, a transcription stops, or the speech model
  finishes downloading. Permission is asked only by a click (Settings, or the invitation in the
  processing dialog), a notice is sent only while Evidra is in the background, and a click raises the
  window (`window:focus` over IPC) and opens the transcript. Kinds are per-device preferences
  (`evidra.notifications`).
- **Languages spoken** (desktop engine, `packages/stt/src/multilingual.ts`): with a main language
  chosen the recording is decoded in it. With none (`auto`) the engine first listens: whisper's own
  language identification over 10 s of the recording every 30 s (the encoder at a third of its size,
  one pass per probe, no text). The recording is then decoded in the language most of it is in, and
  each run of probes in another language is decoded again in that one (`redecode.ts`) and swapped in
  where the first pass wrote over it. It hears a switch of about a probe's length or more: a sentence
  of another language inside the main one stays in the main one, and copy says so.
- **Language** (`packages/i18n`): English and Vietnamese. The locale is resolved once, before the
  first render (saved choice in `evidra.locale`, else the system languages: `navigator.languages`
  on web and in the popup, the OS list passed from the main process on desktop), so there is no
  flash of the wrong language and no reload. It is an external store read with
  `useSyncExternalStore`; the Settings picker updates it live, and so does `languagechange` on web
  and in the popup (desktop reads the OS list at start, so it follows an OS change on next launch). Copy lives in
  typed `defineMessages(en, { vi })` bundles (`packages/workspace/src/messages`), and a test checks
  every bundle has the same keys in both languages. Dates and durations go through the locale in
  `packages/core`.
- **The sample meeting** (web only): the browser cannot record, so a first visit would show only
  empty states. `apps/web/src/main.tsx` calls `offerSampleMeeting` once before the first render; it
  adds one meeting tagged `Sample` (a short transcript, no summary or action items, since no AI is
  connected). It is offered once: a flag (`evidra.sample-offered.v1`) is set the first time, so a
  deleted sample never returns, even after a reload. A workspace that already has meetings is left
  alone. Desktop never calls it. Logic and tests: `packages/core/src/sample.ts`; words:
  `packages/workspace/src/messages/sample.ts`.
- **Ask** (`packages/core/src/ask.ts`): both apps search the transcripts of real meetings and
  cite each matching passage (no model yet).
- **Desktop security**: `sandbox`, `contextIsolation`, no Node in the renderer, a typed
  `window.evidra` bridge, IPC sender checks + Zod payload validation, renderer served from
  `app://evidra` with a strict CSP.
- **React Compiler** is on in web and desktop builds.

## Speech-to-text (desktop)

Read `.claude/skills/desktop-stt-large-v3/SKILL.md` before touching transcription. On desktop,
Record now and Join meeting capture the microphone (plus system audio through loopback on
Windows) as 16 kHz mono float32 in an AudioWorklet and stream it to main
(`<userData>/recordings/<id>.f32`). Upload file decodes any audio or video Chromium can play
(MP3, M4A, WAV, MP4, WebM; up to 1 GB and 4 hours) to the same 16 kHz mono file. On End or
upload, a utility process prepares the audio (shelf + loudness) and runs Whisper large-v3-turbo (Vietnamese fine-tune) through the
addon; segments keep whisper's own timestamps and invented text is dropped. The meeting id is the recording id. Playback streams the file as WAV through
the `evidra-media://` scheme (byte ranges, so seeking works) and the waveform is computed from
it. Meeting links are not captured: Join opens the link and records this computer.

In the app the engine is called **Evidra Voice**: Whisper large-v3-turbo (OpenAI), fine-tuned for
Vietnamese by HNguyen05 (MIT) and quantised to q5_0, on whisper.cpp v1.9.1, with Evidra's own audio
preparation and decoding settings. Settings credits all three; copy never claims a model trained by
Evidra. The model file is the `models-v1` release of this repository (hash-checked on download).

```sh
pnpm --filter @evidra/stt build:native   # once: clones whisper.cpp v1.9.1, builds the addon
pnpm dev:desktop                         # Settings → Speech recognition → Download, then record
```

Windows needs Visual Studio 2019 or 2022 Build Tools with the C++ workload; CMake comes from PATH
or the copy Visual Studio bundles. `native/smoke.mjs` (in `packages/stt`) checks a build outside
Electron.

When transcription stops on a computer you cannot look at (a crash on Linux has no message of its own),
`evidra --engine-check` runs the app's own path over 20 s of audio (the worker process, the addon and
the downloaded model) and prints what the machine has and what happened, including where a crash
happened (loading the model, or how far the decode had got) and how much memory was free. The same
text is saved as `engine-check.txt` in the app's data folder. The Linux release job runs it against the
installed .deb with the real model.

## Desktop installers (Windows, macOS, Linux)

```sh
pnpm package:desktop   # builds the addon if needed, then packages for the system you run it on:
                       # apps/desktop/release/<version>/ Evidra-Setup-<version>.exe (Windows),
                       # Evidra-<version>-mac-<arm64|x64>.dmg, Evidra-<version>-linux-x64.deb
```

Each system builds on its own kind of machine (the addon is native), which is what
`.github/workflows/desktop-release.yml` does. The Windows installer is an NSIS setup (per-user by default, no admin; the install folder can be changed)
with Start menu and desktop shortcuts. The version is `apps/desktop/package.json`. What users need
to know:

- **Not code-signed yet**, so Windows SmartScreen shows "Windows protected your PC": choose
  _More info → Run anyway_. A code-signing certificate removes this.
- **Windows 10/11 x64 with an AVX2 CPU** (Intel Core 4th generation, AMD Ryzen or newer). The
  addon links the C runtime statically, so nothing else has to be installed.
- **First run**: Settings → Speech recognition → Download (515 MB, once, verified by SHA-256).
- Meetings, recordings and the model live in `%APPDATA%\Evidra` and stay when the app is
  uninstalled.

The installed app has no Electron menu (no reload or DevTools) and its Electron fuses forbid
`ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` and `--inspect`.

**macOS and Linux** are built by CI and only checked there (the addon loads); nobody has run them
on real hardware yet (CI also starts the packaged app for 20 seconds and checks it stays up), so
treat them as a first release:

- **macOS 13 or newer** (Electron 44+), one dmg per CPU: Apple silicon (`mac-arm64`, Metal) and Intel
  (`mac-x64`, AVX2). Ad-hoc signed, not notarized: the first launch shows "cannot be opened"; choose System
  Settings → Privacy & Security → Open Anyway (macOS 15 removed the right-click → Open shortcut), or in Terminal:
  `xattr -dr com.apple.quarantine /Applications/Evidra.app`. A Mac managed by a company (MDM) can
  forbid apps that are not notarized, and then nothing here helps: that needs an Apple Developer ID
  certificate and notarization in CI, which this project does not have yet. Recording asks for the
  microphone; it captures the microphone only (system audio is Windows-only).
- **Linux x86-64 (AVX2 CPU)**: install the `.deb` (Ubuntu, Debian: double-click it, or
  `sudo apt install ./Evidra-linux-amd64.deb`); it adds a menu entry, registers `evidra://` links
  and sets up Chromium's sandbox. Only `.deb` systems for now (no Fedora or Arch package, and no
  AppImage: a downloaded one is not executable, so a double-click offers "Disk Image Mounter").
  Microphone only.

Not done yet: speaker identification, summaries and action items (they need an AI model), Linux
arm64 and Windows on ARM.

### Cutting a release

`.github/workflows/desktop-release.yml` builds the installer on GitHub's `windows-latest` runner
and attaches it to a **draft** GitHub Release:

1. Set `version` in `apps/desktop/package.json` (e.g. `0.4.0`) and merge that to `main`.
2. Tag that commit `desktop-v<version>` and push the tag:
   `git tag desktop-v0.4.0 && git push origin desktop-v0.4.0`. The jobs fail if the tag does not
   match the package version.
3. When all four builds (Windows, macOS arm64, macOS x64, Linux) are green, open the draft under
   **Releases**, check the notes and publish it. One draft holds every installer.

**The download links in the web app and the extension** are always the newest installers, one per
system (the web app and the extension pick the one for the visitor's system from their user agent;
an Apple silicon Mac is assumed, Intel is on the `desktop-latest` page):
`https://github.com/pulse-labs-tech/evidra/releases/download/desktop-latest/` + `Evidra-Setup.exe`,
`Evidra-mac-arm64.dmg`, `Evidra-mac-x64.dmg`, or `Evidra-linux-amd64.deb`
(`packages/core/src/links.ts`). `.github/workflows/desktop-latest.yml` refreshes them whenever you
publish a `desktop-v*` release, by copying that release's installers to a release named
`desktop-latest`. The first time (or to repair it), run **Actions → Desktop latest → Run workflow**
with the tag, e.g. `desktop-v0.3.0`. The repository is public, so anyone can download.

**Actions → Desktop release → Run workflow** builds the same installers as workflow artifacts
without creating a release (GitHub shows that button once the workflow is on `main`).

## Extension

`pnpm --filter @evidra/extension build` writes the unpacked Chrome build to
`apps/extension/.output/chrome-mv3`. In Chrome open `chrome://extensions`, turn on **Developer
mode**, choose **Load unpacked** and pick that folder. `pnpm dev:extension` opens a Chrome with it
loaded and reloads on every change. The popup only offers recording on a meeting tab (Meet, Zoom,
Teams); recording itself happens in the desktop app, which the popup opens through an
`evidra://meeting/new` link, so that link works once the desktop installer has been run (it
registers the protocol; `pnpm dev:desktop` does not).

`.github/workflows/extension-release.yml` zips the extension for Chrome and Firefox and attaches
both to a **draft** release: set `version` in `apps/extension/package.json`, tag the commit
`extension-v<version>` and push the tag (`git tag extension-v0.1.0 && git push origin extension-v0.1.0`).
**Actions → Extension release → Run workflow** builds the zips as a workflow artifact only.

## Deploy (web)

The web app deploys to Vercel from the repository root; `vercel.json` holds the whole setup, so
the Vercel project needs no Root Directory or build overrides. It installs only `@evidra/web` and
its workspace dependencies (no Electron or WXT), builds with Vite, serves `apps/web/dist`,
rewrites every route to `index.html` (client-side routing) and caches hashed `/assets/*` for a
year.

`.github/workflows/web-deploy.yml` deploys to production after CI passes on `main` (and from
**Actions → Web deploy → Run workflow**). It builds with the Vercel CLI on the runner and
uploads the result, so it works on any Vercel plan; Vercel's GitHub integration cannot deploy a
private repository owned by a GitHub organization on the Hobby plan. One-time setup, in
**Settings → Secrets and variables → Actions → New repository secret**:

- `VERCEL_TOKEN`: a token from vercel.com → Account Settings → Tokens, scoped to the team that
  owns the project.
- `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`: run `vercel link` in the repository root and copy
  `orgId` and `projectId` from `.vercel/project.json` (gitignored), or take them from the
  project's Settings → General on vercel.com.

If the Vercel project is also connected to this repository through the GitHub integration, every
push to `main` deploys twice; disconnect it under the project's Settings → Git.

## Status

No app uses sample data. The web app starts empty and needs the desktop app to capture; the desktop app records, uploads, transcribes, plays back and searches real meetings on device. The AI
model (summaries, action items, answers), OAuth integrations and email delivery are not connected
yet, and the UI says so where it matters. The mobile app
(Expo) is not started.

## Attribution

UI motion is ported from [ns-ui](https://design.helpmarq.com); each component's header names
its source. Whisper by OpenAI (MIT): Radford et al., _Robust Speech Recognition via Large-Scale Weak
Supervision_. whisper.cpp by Georgi Gerganov and contributors (MIT).
