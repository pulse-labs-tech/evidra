---
name: ui-quality
description: Evidra's bar for UI detail and render performance. Use whenever adding or changing any component, screen, interaction state (hover, focus, active, disabled, selected), animation, list, chart, or anything that updates on a timer — and when reviewing UI code.
---

# UI detail and render performance

A simple UI has nowhere to hide: every state of every control is seen. Check
each item below for the code you touch; verify in the running app, not by
reading code.

## Interaction states — every interactive element has all five

| State | Rule |
|---|---|
| Hover | One quiet step: ghost → `bg-subtle` + `text-ink`; secondary/inputs → `border-line-strong`; cards/rows → border/tint via `cardLink` / `listRow`. Selected things keep their selected colour on hover (`hover:bg-action-subtle hover:text-action`). |
| Focus | Keyboard only (`focus-visible:`), never `focus:` on buttons. Buttons: `ring-2 ring-focus ring-offset-2 ring-offset-surface` (the offset keeps it visible on the primary fill). Fields: `border-action` + `ring-3 ring-action/15`. Inside clipped containers (tabs, rows in `overflow-hidden` panels): `ring-inset`. Rings follow the element's radius: never a ring on `rounded-none`. |
| Active | Compact buttons `scale-[0.97]`. Large surfaces (cards, rows, nav items, tabs) never scale: `active:scale-100`. |
| Disabled | `opacity-50`, `cursor-not-allowed`, and no hover change (`disabled:hover:*` resets it). Never swap the fill to grey — it reads as a different, broken control. |
| Selected / current | Router links: style `data-[status=active]:` (TanStack sets it); never `activeProps.className`, which concatenates classes without tailwind-merge so the winner depends on CSS order. |

Use the kit, don't restyle: `Button`/`buttonClass`, `field`, `cardLink`, `listRow`,
`chevronNudge` (`packages/ui`). A clickable card is a `<Link className={cardLink}>`,
not a `Panel` wrapping a `Button` (the button's hover fill pokes past the
panel's rounded corners, and the whole card shrinks on press).

Small details that count:
- Icon-only buttons are square (`Button` without children is 44×44) and named
  (`aria-label`; the tooltip shows it).
- Arrows/chevrons come after the label and nudge 2px on hover (`chevronNudge`).
- Numbers that tick use `tabular-nums` so text doesn't jitter.
- Hover tints on dark surfaces (banners, toasts) use the surface colour at
  low opacity, not `bg-subtle`.
- Colours are tokens only; dark mode is checked for every change.
- Dropdowns: solid `bg-surface` panel, `text-ink` options, `bg-subtle` active
  row, `text-action` check for the selected one. No decorative layers that
  tint the surface.

## Render performance

React Compiler is on, but structure still decides what re-renders:

1. **Anything on a timer gets its own leaf.** A clock, progress or playhead
   is read by the smallest component that prints it (`CaptureClock`,
   `CaptureProgressValue`, `AudioPlayer`). Screens read status hooks that
   change only on transitions (`useCaptureStatus`).
2. **Select narrowly.** XState: `useSelector` returning a primitive or with a
   comparator. External stores: `useSyncExternalStore` with a selector that
   returns a primitive (`usePlaybackValue`). Derive the coarse value in the
   selector (e.g. "active segment", "chunks shown"), not in the component.
3. **Split contexts by change rate.** Actions (stable) separate from state:
   `useUiActions()` never re-renders its caller; only the dialog host and the
   toast host read the state.
4. **Hover must not re-render lists.** Use CSS (`hover:`, `focus-visible:`)
   for highlights and one delegated listener on the container; memo the
   items (`ActivityHeatmap` cells, `Waveform` bars).
5. **Memo keys are values, not fresh objects.** Key `useMemo`/effects on
   strings or ids; an array literal from the parent changes every render and
   restarts animations.
6. **Don't mirror props into state in effects.** Adjust during render
   (`if (prop !== seen) { setSeen(prop); … }`) or move the playhead in a layout
   effect on an external store.
7. **Animations run outside React.** rAF/WAAPI on refs; React state never
   changes per frame. Stop loops when settled; respect reduced motion.

## Verify

- Run the app and probe each state you touched: hover, keyboard focus (Tab),
  press, disabled, selected — light and dark, desktop and 390px wide.
- For timers/lists, confirm what re-renders (React DevTools "Highlight
  updates", or a render counter) while the clock runs or the pointer moves.
- `pnpm check` must pass.
