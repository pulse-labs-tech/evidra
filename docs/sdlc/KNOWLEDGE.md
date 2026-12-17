---
doc: knowledge
scanned_at: 2026-12-16
commit: 8a7e0ef
---

# Project knowledge

<!-- Written by the knowledge skill. Pointers (path:line) over prose; keep it under ~250 lines.
Every later step reads the sections it needs instead of rescanning the repo. -->

## Product

Evidra: meeting intelligence with the evidence behind every answer. Capture a meeting with consent,
get a cited transcript, and ask questions whose every claim links back to the moment it was said
(`README.md`). Personal tool today; one codebase, three surfaces:

- **Desktop** (Electron, `apps/desktop`, v0.10.2): real data only. Record / Join / Upload, captured
  and transcribed on device by **Evidra Voice** (Whisper large-v3 q5_0 on whisper.cpp v1.9.1),
  after the meeting, not live. System audio on Windows only; macOS/Linux builds are CI-made and
  not run on real hardware.
- **Web** (Vite SPA, `apps/web`): the demo. Cannot record; starts empty, offers one tagged sample
  meeting once (`packages/core/src/sample.ts`, `apps/web/src/main.tsx:18`).
- **Extension** (WXT MV3, `apps/extension`, v0.4.1): popup detects a meeting tab (Meet, Zoom,
  Teams), hands off to desktop via `evidra://meeting/new`.

Not connected yet (UI must say so): AI summaries / action items / answers, OAuth integrations,
email, speaker identification. Ask is a local keyword search with citations, no model.
Scope decisions (2026-12-07): Integrations and Automations stay as honest "Not yet" pages, never
removed; mobile app, skill marketplace, advanced governance, custom templates are dropped.

## Stack and commands

pnpm + Turborepo, Node ≥ 22.12 (`.node-version`), TypeScript 7, React (Compiler on), Tailwind,
TanStack Router + Query, XState, Zod, Vitest, oxlint + oxfmt.

| Purpose           | Command                                                            | Notes                                                                                  |
| ----------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Install           | `corepack enable && pnpm install`                                  | Electron binary missing → `node node_modules/electron/install.js` in `apps/desktop`    |
| Run               | `pnpm dev` (web :5173) · `pnpm dev:desktop` · `pnpm dev:extension` | `.claude/launch.json` has preview configs                                              |
| Native STT addon  | `pnpm --filter @evidra/stt build:native`                           | Windows needs VS 2019/2022 C++ Build Tools; check with `packages/stt/native/smoke.mjs` |
| Test              | `pnpm test` (`turbo run test`)                                     | Vitest only, no e2e                                                                    |
| Lint / type-check | `pnpm lint` · `pnpm format:check` · `pnpm typecheck`               | `pnpm format` to fix                                                                   |
| All gates         | `pnpm check`                                                       | lint · format · typecheck · test · build; same as CI (`package.json:12-18`)            |
| Build             | `pnpm build` · `pnpm package:desktop`                              | installers in `apps/desktop/release/<version>/`                                        |
| Generated assets  | `pnpm icons` · `pnpm og`                                           | from `packages/ui/src/brand/mark.json`; commit the output                              |

## Architecture map

```
apps/web ──┐                       ┌─ packages/core   domain: Zod schemas, repository, ask, export, format
apps/desktop renderer ─┼─ packages/workspace ─┼─ packages/ui     design system (ns-ui ports), tokens
           │  (routes, screens,    └─ packages/i18n   en/vi locale store, defineMessages
           │   dialogs, Query hooks, XState capture)
apps/desktop main ── utility process ── packages/stt (Node only: models, audio prep, guard, N-API addon)
apps/extension popup (own UI, no workspace)
```

- Mounts: web `apps/web/src/main.tsx:26-31`; desktop renderer
  `apps/desktop/src/renderer/src/main.tsx:40-60`; extension `apps/extension/entrypoints/popup/main.tsx:14`.
- Platform seam: `WorkspacePlatform` `packages/workspace/src/platform.ts:78-100` (kind, saveFile,
  notifier?, encryption?, processMeeting?, recorder?, speechModel?, meetingLink?, recordings?).
  Anything web vs desktop goes through it.
- Router: `packages/workspace/src/router.tsx:26-36` (tree), `:38` createWorkspaceRouter, `:41`
  QueryClient staleTime 30 s, `:55-56` preload on intent.
- Desktop IPC contract: `apps/desktop/src/shared/api.ts:7-27` (19 channels), `DesktopApi` `:137-200`;
  preload bridge `apps/desktop/src/preload/index.ts:71-130` (`window.evidra`).
- Main validates with Zod (`apps/desktop/src/main/index.ts:87-105`) and checks the sender
  (`trusted()` `:169-170`); navigation blocked `:161-162`. Protocols `main/protocol.ts`: `app://`
  renderer `:90`, `evidra-media://` WAV with byte ranges `:47`; `evidra://` links `main/meeting-link.ts`.
- Main modules (`apps/desktop/src/main/`): index (window, IPC), recordings, transcription
  (utilityProcess runner), stt-worker (owns addon), stt-protocol, workspace-file (encrypted doc),
  at-rest (AES-256-GCM), storage-key, storage-reset, engine-check (`--engine-check`), linux-system.
- **Record → transcript** (desktop): XState `packages/workspace/src/capture/capture-machine.ts:199`
  (`idle → recording ⇄ paused → processing → ready | failed`) → renderer recorder
  `apps/desktop/src/renderer/src/capture/recorder.ts:55-86` (AudioWorklet, 16 kHz mono f32) →
  `main/index.ts:298-316` → `main/recordings.ts:81` (`<userData>/recordings/<id>.f32`) →
  `renderer/.../process-meeting.ts:81-90` → `main/transcription.ts:41,68` (fork) →
  `main/stt-worker.ts:49-50` (addon `Transcriber`) → `process-meeting.ts:113-115` (addMeeting,
  logActivity). Meeting id = recording id.
- STT package `packages/stt/src/index.ts:6-17`: models (pins `models.ts:13-20`), model-store
  (SHA-256 verify `:145`), audio-filter (shelf + loudness), guard (drops invented text), redecode,
  multilingual (listen-first probes), cut-lines, memory, cpu, wav. Addon
  `packages/stt/native/{build.mjs,CMakeLists.txt,src/addon.cc}`.
- Where state lives: server-ish data via `WorkspaceRepository` + TanStack Query; URL state in
  search params; UI state in `shell/ui-state.tsx`; capture in the XState machine (memory only).

## Domain glossary

| Term                      | Meaning                                                                     | Where in code                                     |
| ------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------- |
| Meeting                   | id, title, tag, startedAt, durationMinutes, participants, language?, cover? | `packages/core/src/schemas.ts:19-31`              |
| Segment                   | transcript line; `startSeconds` is the citation anchor                      | `schemas.ts:38-47`                                |
| ActionItem                | owner?, due (YYYY-MM-DD), done, sourceSeconds                               | `schemas.ts:50-62`                                |
| Summary                   | versioned, editedByUser                                                     | `schemas.ts:65-79`                                |
| Automation / WorkflowStep | flow after "Confirm action items" (not connected)                           | `schemas.ts:155-177`                              |
| WorkspaceDocument         | the one persisted root, `version: 1`                                        | `schemas.ts:181-192`                              |
| AnswerClaim               | citation: meetingId, sourceSeconds, speaker, excerpt                        | `packages/core/src/ask.ts:13-21`                  |
| Evidra Voice              | copy name for the on-device engine (code keeps technical names)             | `AGENTS.md`, `packages/stt`                       |
| Sample meeting            | web-only, tagged, offered once                                              | `packages/core/src/sample.ts:28`                  |
| Listen first              | main language `auto`: language-ID probes, then redecode foreign stretches   | `packages/stt/src/multilingual.ts`, `redecode.ts` |
| Guard                     | drops fabricated segments (e.g. fake outro lines)                           | `packages/stt/src/guard.ts`                       |

## Data and APIs

- No backend. `WorkspaceRepository` `packages/core/src/repository.ts:25-63`; local impl
  `createLocalRepository` `:111`; key `evidra.workspace.v1` `:93`. Invalid JSON or schema failure
  falls back to a fresh workspace (`:125-136`) — silent data loss risk on schema change.
- Migration: only `legacy.ts:18` (`withoutSampleData`); no version-bump path exists yet.
- Desktop storage: encrypted `evidra.<key>.json.enc` in `userData/workspace`
  (`main/workspace-file.ts`, `at-rest.ts`, `storage-key.ts`); one-time localStorage migration
  `renderer/src/main.tsx:18-35`. Recordings `userData/recordings`, models `userData/models`
  (`%APPDATA%\Evidra` on Windows; survives uninstall).
- Query keys/options `packages/workspace/src/data/queries.ts:18-66`; mutations `:69-210`
  (optimistic action items `:69`); loaders in each screen's `createRoute`.
- Preference keys (localStorage): `evidra.locale`, `evidra.theme`, `evidra.notifications`,
  `evidra.setup`, `evidra.transcript-size`, `evidra.sample-offered.v1`.
- Export: Markdown, en/vi headings `packages/core/src/export.ts:10-60`.
- Ask: `ask.ts:92` createTranscriptSearch (scopes this meeting / workspace, limit 4, accent folding).
- External: model download from Hugging Face (pinned commit + SHA-256); download links
  `packages/core/src/links.ts` → GitHub release `desktop-latest`; Vercel for web.

## UI

- Design source: **ns-ui (design.helpmarq.com) + the kit in `packages/ui`** (user decision
  2026-12-16). Prototypes in `../Evidra Prototype/` are reference only.
- Routes (9): `/`, `/meetings` (q, view), `/meetings/$meetingId` (tab, t, from), `/ask`,
  `/automations` (tab), `/integrations`, `/settings`, `/capture/live`, `/setup` (step) —
  each in `packages/workspace/src/screens/*.tsx`.
- Dialogs: one `Dialog` union `shell/ui-state.tsx:11-19` (8 ids) rendered by
  `shell/dialog-host.tsx:18-53`; files in `packages/workspace/src/dialogs/`.
- Kit: `buttonClass` `packages/ui/src/components/button.tsx:35`, `field` `input.tsx:9`,
  `cardLink`/`listRow`/`coverLink` `panel.tsx:21-36`, `cn` `lib/cn.ts:8`, Icon `components/icon.tsx`.
- Tokens: `packages/ui/src/styles.css` `@theme` light `:13-119`, `.scheme-dark` `:142-191`,
  `.scheme-light` `:192-231`, reduced motion `:433`. Theme class on `<html>` (`shell/theme.ts`,
  `shell/app-shell.tsx:80`).
- i18n: `packages/i18n/src/messages.ts:25-37` (defineMessages / useMessages / getMessages);
  12 bundles in `packages/workspace/src/messages/`; parity test `messages/messages.test.ts`.
- a11y: Modal focus trap + return focus `packages/ui/src/components/modal.tsx:155-195`; Select
  combobox `select.tsx:188`; Tabs roles `tabs.tsx:133`; Toast `role=status` `toast.tsx:47`.
- Motion: `packages/ui/src/lib/motion.ts`, `lib/presence.ts:20`; ns-ui source in each header.
- Bar: `.claude/skills/ui-quality/SKILL.md` (all states, leaf re-renders, light + dark).

## Conventions

- Rules of record: `AGENTS.md` (palette, icons, copy honesty, i18n, where code goes).
- Commits: subject prefixed by area/version, no Conventional Commits — `Desktop 0.10.2: …`,
  `STT skill: …`, `CI: …`, `Web: …`. Branches `feat/*`, `ci/*`. Work lands on `main`.
- Tags: `desktop-v<version>`, `extension-v<version>`, `models-v1`; tag must match package version.
- Formatting: oxfmt printWidth 100, single quotes; oxlint correctness=error, `import/no-cycle` error
  (`.oxlintrc.json`).
- Logging: `console.*` with `[stt]`, `[storage]`, `[workspace]`, `[recordings]` prefixes in desktop
  main (`main/index.ts:289-513`). No logging library, no React error boundaries.
- Errors to the user: Toast via `shell/ui-state.tsx` `useToastMessage`; system notification only
  when desktop is in the background (`shell/notify.ts`).
- Feature switches: none in app code; STT dev env vars `EVIDRA_ADDON`, `EVIDRA_CTX`, `EVIDRA_OPTS`
  (`packages/stt/native/smoke.mjs`), `EVIDRA_OPENMP` (CMake).
- User works in Vietnamese; code, copy keys and commits in English. Plan first, then execute exactly.

## Quality bars

- **Definition of done** (user, 2026-12-16): `pnpm check` green, verified in the running app
  (light and dark), Opus diff review, commit only when the user asks.
- Tests: 40 Vitest files — desktop main 8, core 11, stt 12, workspace 4, i18n 2, ui 2, extension 1;
  web none; no e2e. jsdom for ui/i18n, node for desktop/stt.
- CI `.github/workflows/ci.yml`: push to main + PRs, ubuntu, `pnpm install --frozen-lockfile`,
  lint, format:check, typecheck, test, build.
- Release workflows: `desktop-release.yml` (tag `desktop-v*`, 4-OS matrix, smoke, draft release),
  `desktop-latest.yml` (republish as `desktop-latest`), `desktop-release-attach.yml`,
  `extension-release.yml` (tag `extension-v*`), `web-deploy.yml` (after CI on main → Vercel;
  secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
- Platforms: Windows 10/11 x64 AVX2 (primary, unsigned → SmartScreen); macOS 13+ arm64/x64 ad-hoc
  signed; Linux x64 `.deb`. STT runs slower than real time on CPU.
- STT changes follow `.claude/skills/desktop-stt-large-v3/SKILL.md` (benchmarks on the 20-min
  reference recording, one variable at a time).
- Smooth render: measure long tasks / CLS for UI changes, not only looks.

## External knowledge

| Source             | Link                                                           | What it covers                                    | Last checked                              |
| ------------------ | -------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------- |
| ns-ui              | https://design.helpmarq.com                                    | Source of UI components and motion                | 2026-12-16 (not fetched)                  |
| Product definition | `../meetly-platform-product-definition.md`                     | Product scope; §32 keep/drop annotated 2026-12-07 | status unconfirmed                        |
| Business rules v5  | `../Business rules – Evidra live transcript (prototype v5).md` | Live transcript rules (prototype)                 | status unconfirmed                        |
| UI guideline       | `../meetly-ui-guideline-design-system.md`                      | Older design guideline                            | reference only                            |
| Evidra Prototype   | `../Evidra Prototype/`                                         | Figma Make prototype, partly ported               | reference only                            |
| whisper.cpp        | https://github.com/ggml-org/whisper.cpp (v1.9.1)               | STT runtime                                       | pinned in `packages/stt/native/build.mjs` |

## Risk areas

- **STT engine** `packages/stt/**`, `apps/desktop/src/main/{transcription,stt-worker}.ts`: decode is
  chaotic; fabricated segments are worse than gaps (evidence product). Benchmarks required.
- **Desktop security** `apps/desktop/src/main/index.ts` IPC handlers, `protocol.ts`, CSP, fuses:
  every new channel needs Zod + `trusted()`.
- **Local data** `packages/core/src/repository.ts:125-136`: a schema change that fails parsing
  resets the workspace silently; no migration path beyond `legacy.ts`. Desktop data is encrypted
  (`at-rest.ts`, `storage-key.ts`) — key loss = data loss.
- **Releases**: unsigned installers; version/tag coupling; `desktop-latest` drives download links.
- Desktop 0.10.0–0.10.2 have no `desktop-v0.10.*` tag yet (latest tag `desktop-v0.9.9`).

## Lessons learned

<!-- Appended by retro. -->

## Unknowns

- Which product docs are still current (product definition, business rules v5, `PULSE.md`) —
  asked 2026-12-16, not answered.
- Which areas the user considers most sensitive — asked, not answered (risk list above is inferred).
- Release cadence and whether 0.10.x should be tagged.
- Real-hardware status of macOS/Linux builds.
- Calendar and Sharing/Team analytics: undecided / likely dropped if Evidra stays personal.
