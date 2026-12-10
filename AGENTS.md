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
- The logo (a lowercase "e" drawn as one stroke, with the full stop in its opening) has one
  source, `packages/ui/src/brand/mark.json`. In the UI it is `<Logo>` / `<LogoMark>` only (token
  colours, so it follows the theme): never redraw it, never put `Icon name="file"` in a tile.
  Static files (favicon.svg/.ico, apple-touch-icon, desktop `build/icon.png`, extension
  `public/icon/*`) are generated: change `mark.json`, run `pnpm icons`, commit the output. The
  link-preview image `apps/web/public/og-image.png` (1200×630) is generated too: `pnpm og`
  (headless Edge/Chrome, Geist, no sample text), after changing the mark or its copy.
  Aubergine tile where the surface is light or unknown (desktop icon, iOS), violet where it may be
  dark (extension toolbar); the tab icon switches with the OS scheme.
- Locale and message machinery → `packages/i18n`. User-facing copy is never hard-coded in a
  component: it goes in a `defineMessages(en, { vi })` bundle (`packages/workspace/src/messages`,
  `apps/*/…/messages.ts`) and is read with `useMessages` (or `getMessages` outside React, at the
  moment the text is made). Every bundle needs both languages; `messages.test.ts` enforces it. Stable
  ids (`'Recorded'`, tab ids, `<option value>`) are not copy: show them through messages. Dates,
  durations and exports take a `Locale` (`packages/core`); `@evidra/ui` components take label props.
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
- Palette (ns-ui anti-slop rules, Geist values; the dark ones are measured on vercel.com): neutral
  greys and **one** purple, spent on the main features only: the primary action (`bg-action` +
  `text-on-action`), the current place (nav, tab, selection: `bg-accent-subtle text-accent`),
  playback, citations, the AI mark, the chart series. Purple as text is `text-accent`, never
  `text-action` (that is a fill). The record and audio controls are where colour is richest:
  the `tonal` Button variant, red only for "on air" and stop. No second accent hue, no
  gradients, no coloured shadows; floating surfaces use `shadow-menu` / `shadow-modal`. Success,
  warning and danger only ever mean state. Radii: controls `rounded-md`, cards `rounded-lg`,
  dialogs `rounded-xl`, picture cards (a cover with a caption below, `coverLink`) `rounded-2xl`.
  Light neutrals are warm (canvas `#f6f6f3`, line `#e5e5e0`, Pinterest's grayscale); dark stays
  Vercel's pure neutrals. Pinterest's red is not used: red means on-air and stop only.
- Meeting covers (`MeetingCover`) are generated art, not photos: no stock imagery, nothing that
  pretends to show what was said. Like a photo they are content, not chrome, so their palettes
  are the one place hues other than the accent appear (and they are eased down on dark). The
  interface around them stays neutral. They are decorative, never derived from the transcript.
- Brand marks (integrations: Jira, Linear, Slack, Telegram…) are the other exception: they are
  the makers' identity, so they keep their own colours (`brand-*` tokens, lifted on dark only
  where a colour would vanish). Jira is orange (`#ff8b00`) by the product owner's decision. Only the mark is coloured: its tile, the
  card and every control around it stay neutral. A mark with no colour of its own (Notion) and
  generic glyphs (email) take the text colour. Marks are Simple Icons paths (CC0) in `icon.tsx`.
- Icons: only through `<Icon name=… />` (`packages/ui/src/components/icon.tsx`, Iconsax: Linear
  by default, `duotone` = Bulk for the selected item). Never import an icon set elsewhere. No
  sparkle glyph (the generic "AI" mark): the assistant and summary use `summary`, Ask uses `ask`.
  Iconsax has no bare tick or cross; `check` and `close` are drawn in that file on the same grid.
- Toasts and other floating surfaces use the page's own surface with a hairline border (as ns-ui
  does), never an inverted ink slab. The purple is tonal and low-chroma (saturated purple reads
  gaudy, pastel washed out): light fill is the aubergine `#4c2a85`, dark fill the violet
  `#7655cc`, dark text/icons the lavender `#c4b0f5`. Never hardcode `text-white` on `bg-action`:
  use `text-on-action`.
- Copy must be honest about what is simulated. The web app is the demo (`platform.demo`, sample
  data, simulated capture). Desktop shows real data only: Record, Join and Upload are captured and
  transcribed on device; AI (summaries, action items, answers), OAuth and meeting-link capture
  are not connected, so desktop hides those controls or says so. Never add sample data on desktop. The web app's one tagged sample meeting
  (`offerSampleMeeting`, offered once) is the only sample there is.
  The on-device engine is called **Evidra Voice** in copy (Whisper large-v3-turbo fine-tuned for Vietnamese by
  HNguyen05, q5_0, on whisper.cpp, with our own audio preparation and settings): Settings credits
  Whisper (OpenAI), the fine-tune's author and whisper.cpp, and nothing says Evidra trained the model.
  Its text has no capitals or full stops and often spells an English term as Vietnamese sounds
  (SKILL.md, "Model"): never promise otherwise, and never claim it is more accurate than the
  one before without a WER against a hand-typed reference. It runs after the meeting, not live: on CPU it takes
  longer than the recording, and copy says so. Code, ids and file names keep the technical names.
  Never name a language in copy that the person did not choose: the engine hears Vietnamese, English
  or any of the languages in Settings, and with no main language it listens for the ones spoken
  (`useSpokenIn`). It does not follow a switch of a sentence or two, and copy says so.
  System audio (what the speakers play) is captured on Windows only; macOS and Linux record the
  microphone, and their builds are CI-made and not yet run on real hardware: say so, never imply
  more.
- WXT auto-imports are excluded from `packages/` (see `apps/extension/wxt.config.ts`); import
  explicitly.
- Speech-to-text work: follow `.claude/skills/desktop-stt-large-v3/SKILL.md` exactly.
- Any UI change: follow `.claude/skills/ui-quality/SKILL.md` — every interactive element has
  hover, keyboard focus, active, disabled and selected states from the kit (`buttonClass`,
  `field`, `cardLink`, `listRow`), and anything on a timer or under the pointer re-renders only
  its own leaf. Verify states in the running app, light and dark.
