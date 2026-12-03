# Evidra — agent guide

pnpm + Turborepo monorepo. Read `README.md` for the layout and architecture; this file is the
rules.

## Commands

- `pnpm install` — needs pnpm on PATH (`corepack enable`).
- `pnpm check` — lint (oxlint) · format check (oxfmt) · typecheck (TypeScript 7) · test (Vitest)
  · build. Run it before every commit; CI runs the same.
- `pnpm format` — format with oxfmt (printWidth 100, single quotes).
- When running turbo outside a terminal, pass `--ui=stream`.

## Where things go

- Domain logic, schemas, formatting → `packages/core` (no React, no DOM APIs beyond `crypto`).
- Visual components → `packages/ui`, one per file, exported from `src/index.ts`. Ports of ns-ui
  (design.helpmarq.com) keep their timings and name the source in a header comment. ns-ui is the
  first place to look for any new UI or motion.
- Screens, dialogs, data hooks → `packages/workspace`. A route lives in its screen file
  (`createRoute` + component); `router.tsx` assembles the tree.
- Anything that differs between web and desktop goes through `WorkspacePlatform`.
- Desktop main/preload code → `apps/desktop/src/{main,preload}`; the IPC contract is
  `src/shared/api.ts`; main validates every payload with Zod and checks the sender.

## Rules

- Server data: TanStack Query only. URL state: TanStack Router search params with Zod schemas
  (`.default().catch()`, and `stripSearchParams` for defaults). Client UI state: local state or
  `useUiState`. No global stores.
- Don't call setState inside effects to mirror props; adjust state during render instead.
- Class names: `cn()` (tailwind-merge) whenever a component accepts `className`.
- Colours: tokens only (`bg-surface`, `text-secondary`…). Light values live in `@theme`, dark in
  `.scheme-dark` (`packages/ui/src/styles.css`). Never `light-dark()`: the production CSS build
  breaks it.
- Copy must be honest about what is simulated. The web app is the demo (`platform.demo`, sample
  data, simulated capture). Desktop shows real data only: Record, Join and Upload are captured and
  transcribed on device; AI (summaries, action items, answers), OAuth and meeting-link capture
  are not connected, so desktop hides those controls or says so. Never add sample data on desktop.
- WXT auto-imports are excluded from `packages/` (see `apps/extension/wxt.config.ts`); import
  explicitly.
- Speech-to-text work: follow `.claude/skills/desktop-stt-phowhisper/SKILL.md` exactly.
- Any UI change: follow `.claude/skills/ui-quality/SKILL.md` — every interactive element has
  hover, keyboard focus, active, disabled and selected states from the kit (`buttonClass`,
  `field`, `cardLink`, `listRow`), and anything on a timer or under the pointer re-renders only
  its own leaf. Verify states in the running app, light and dark.
