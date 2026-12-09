// Change a meeting's cover. A cover is generated art, so this chooses among what can be drawn: a
// composition (the style), a palette (the colour) and a shuffle that re-rolls the shapes. The
// preview is the real cover and changes as the choices do; nothing is saved until "Save cover",
// and "Back to automatic" returns to the one drawn from the meeting's id.

import type { MeetingCoverStyle } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Button, COVER_COMPOSITIONS, COVER_PALETTES, cn, MeetingCover } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { queries, useSetMeetingCover } from '../data/queries';
import { commonMessages } from '../messages/common';
import { dialogMessages } from '../messages/dialogs';
import { useServices } from '../services';
import { useErrorText } from '../shell/error-text';
import { useUiActions } from '../shell/ui-state';

/** The order of the UI's compositions and palettes (packages/ui meeting-cover.tsx), by name. */
const COMPOSITION_NAMES = ['arches', 'orbs', 'bars', 'tiles'] as const;
const PALETTE_NAMES = ['violet', 'plum', 'apricot', 'sage', 'night', 'dusk'] as const;

const same = (a: MeetingCoverStyle | undefined, b: MeetingCoverStyle | undefined) =>
  JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});

/** A choice among covers: the ring is the selection (the accent), and focus has its own ring. */
const choice =
  'relative block shrink-0 overflow-hidden outline-none transition-[box-shadow,scale] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100';

export function MeetingCoverDialog({ meetingId }: { meetingId: string }) {
  const t = useMessages(dialogMessages).cover;
  const common = useMessages(commonMessages);
  const errorText = useErrorText();
  const services = useServices();
  const { closeDialog, notify } = useUiActions();
  const { data: meeting } = useSuspenseQuery(queries.meeting(services, meetingId));
  const save = useSetMeetingCover(meetingId);
  const saved = meeting?.cover;
  const [draft, setDraft] = useState<MeetingCoverStyle | undefined>(saved);
  if (!meeting) return null;

  const change = (patch: MeetingCoverStyle) => setDraft({ ...draft, ...patch });
  // what the style tiles and the colour dots show is the cover as chosen so far, so each one
  // previews exactly what picking it does
  const shown = (patch: MeetingCoverStyle) => ({ ...draft, ...patch });

  return (
    <>
      <div
        role="img"
        aria-label={t.preview}
        className="mx-auto aspect-[4/3] w-full max-w-[15rem] overflow-hidden rounded-2xl border border-line"
      >
        <MeetingCover seed={meetingId} cover={draft} />
      </div>
      <p className="mt-4 text-sm leading-6 text-secondary">{t.body}</p>

      <p id="cover-style" className="mb-2 mt-5 text-sm font-medium">
        {t.style}
      </p>
      <div role="radiogroup" aria-labelledby="cover-style" className="grid grid-cols-4 gap-2">
        {Array.from({ length: COVER_COMPOSITIONS }, (_, i) => {
          const selected = draft?.composition === i;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={t.compositions[COMPOSITION_NAMES[i]!]}
              title={t.compositions[COMPOSITION_NAMES[i]!]}
              onClick={() => change({ composition: i })}
              className={cn(
                choice,
                'aspect-[4/3] rounded-lg border border-line',
                selected
                  ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface'
                  : 'hover:border-line-strong',
              )}
            >
              <MeetingCover seed={meetingId} cover={shown({ composition: i })} />
            </button>
          );
        })}
      </div>

      <p id="cover-colour" className="mb-2 mt-5 text-sm font-medium">
        {t.colour}
      </p>
      <div role="radiogroup" aria-labelledby="cover-colour" className="flex flex-wrap gap-3">
        {COVER_PALETTES.map((palette, i) => {
          const selected = draft?.palette === i;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={t.palettes[PALETTE_NAMES[i]!]}
              title={t.palettes[PALETTE_NAMES[i]!]}
              onClick={() => change({ palette: i })}
              className={cn(
                choice,
                'h-10 w-10 rounded-full border border-line [.scheme-dark_&]:brightness-[0.82]',
                selected
                  ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface'
                  : 'hover:border-line-strong',
              )}
              style={{ backgroundColor: palette.bg }}
            >
              {/* the palette's two main colours, side by side */}
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 h-1/2 w-1/2"
                style={{ backgroundColor: palette.a }}
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 h-1/2 w-1/2"
                style={{ backgroundColor: palette.c }}
              />
            </button>
          );
        })}
      </div>

      {save.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {errorText(save.error)}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          icon="shuffle"
          onClick={() => change({ variation: 1 + Math.floor(Math.random() * 999_999) })}
        >
          {t.shuffle}
        </Button>
        <Button disabled={!draft} onClick={() => setDraft(undefined)}>
          {t.automatic}
        </Button>
        <span className="flex-1" />
        <Button onClick={closeDialog}>{common.cancel}</Button>
        <Button
          variant="primary"
          disabled={same(draft, saved) || save.isPending}
          onClick={() =>
            save.mutate(draft ?? null, {
              onSuccess: () => {
                closeDialog();
                notify(t.saved);
              },
            })
          }
        >
          {t.save}
        </Button>
      </div>
    </>
  );
}
