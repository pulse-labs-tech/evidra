# Evidra

Meeting intelligence with the evidence behind every answer: capture a meeting with consent,
get a cited transcript, summary and action items, and ask questions whose every claim links back
to the moment it was said.

One codebase, three surfaces:

| App              | Stack                                                               | Run                                |
| ---------------- | ------------------------------------------------------------------- | ---------------------------------- |
| `apps/web`       | Vite 8 SPA · TanStack Router                                        | `pnpm dev` → http://localhost:5173 |
| `apps/desktop`   | Electron 45 · electron-vite · on-device Vietnamese STT (PhoWhisper) | `pnpm dev:desktop`                 |
| `apps/extension` | WXT · Manifest V3 (Chrome, Firefox)                                 | `pnpm dev:extension`               |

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
  workspace/   the meeting workspace: routes, screens, dialogs, TanStack Query hooks,
               XState capture machine — shared by web and desktop
  stt/         on-device speech-to-text (Node only): pinned models, verified download,
               the whisper.cpp v1.9.1 N-API addon (native/)
```

## Architecture

- **Data** goes through `WorkspaceRepository` (`packages/core`). Today it is
  `createLocalRepository` (local storage, Zod-validated, falls back to the sample workspace);
  the API client will implement the same interface. Screens read it through TanStack Query
  (`packages/workspace/src/data/queries.ts`); route loaders prefetch with the same options.
- **Navigation state lives in the URL**: `/meetings/:id?tab=transcript&t=154&from=overview`
  reopens the exact cited moment. Search params are validated with Zod.
- **Capture** is an XState machine (`idle → recording ⇄ paused → processing → ready | failed`).
  Hosts plug in a recorder and the processor: the web app simulates both and ends on the sample
  meeting; desktop records audio and transcribes it on device.
- **Platform seam**: `WorkspacePlatform` (save file, speech model, recorder, processor). Web downloads a
  blob; desktop opens a native save dialog over IPC.
- **Desktop security**: `sandbox`, `contextIsolation`, no Node in the renderer, a typed
  `window.evidra` bridge, IPC sender checks + Zod payload validation, renderer served from
  `app://evidra` with a strict CSP.
- **React Compiler** is on in web and desktop builds.

## Speech-to-text (desktop)

Read `.claude/skills/desktop-stt-phowhisper/SKILL.md` before touching transcription. On desktop,
Record now and Join meeting capture the microphone (plus system audio through loopback on
Windows) as 16 kHz mono float32 in an AudioWorklet and stream it to main
(`<userData>/recordings/<id>.f32`). On End, a utility process runs PhoWhisper medium with Silero
VAD through the addon; segments keep their VAD timestamps. Upload and meeting links stay
simulated.

```sh
pnpm --filter @evidra/stt build:native   # once: clones whisper.cpp v1.9.1, builds the addon
pnpm dev:desktop                         # Settings → Speech recognition → Download, then record
```

Windows needs Visual Studio 2019 or 2022 Build Tools with the C++ workload; CMake comes from PATH
or the copy Visual Studio bundles. `native/smoke.mjs` (in `packages/stt`) checks a build outside
Electron. Not done yet: speaker identification, recording playback, uploads, and a tested macOS
build (`build:native` is set up for it).

## Deploy (web)

The web app deploys to Vercel from the repository root; `vercel.json` holds the whole setup, so
the Vercel project needs no Root Directory or build overrides. It installs only `@evidra/web` and
its workspace dependencies (no Electron or WXT), builds with Vite, serves `apps/web/dist`,
rewrites every route to `index.html` (client-side routing) and caches hashed `/assets/*` for a
year. With the GitHub integration, `main` deploys to production and every pull request gets a
preview.

## Status

The workspace runs on a sample workspace. The desktop app records and transcribes meetings on
device; on the web, capture stays simulated. The AI model, OAuth integrations and email delivery
are not connected yet, and the UI says so where it matters. The mobile app
(Expo) is not started.

## Attribution

UI motion is ported from [ns-ui](https://design.helpmarq.com); each component's header names
its source. PhoWhisper by VinAI Research (BSD-3-Clause): Le, Nguyen & Nguyen, _PhoWhisper:
Automatic Speech Recognition for Vietnamese_, ICLR 2024 Tiny Papers.
