// The live transcript: a new sample turn every 8 recorded seconds, the way a
// real transcript would arrive in chunks. Only this component follows the
// clock (through a selector that changes once per chunk, not per tick).

import { formatTime, SAMPLE_CONVERSATION } from '@evidra/core';
import { Avatar, cn } from '@evidra/ui';
import { useLayoutEffect, useRef } from 'react';
import { transcriptText, useTranscriptSize } from '../shell/transcript-size';
import { CaptureContext } from './capture-context';

const CHUNK_SECONDS = 8;
const SPEAKERS = [...new Set(SAMPLE_CONVERSATION.map((s) => s.speaker))];

/** Turns shown after `elapsed` seconds of recording. */
export const chunksAt = (elapsed: number) =>
  Math.min(SAMPLE_CONVERSATION.length, 1 + Math.floor(elapsed / CHUNK_SECONDS));

/** Element id of a live turn, so a note can scroll to the moment it came from. */
export const liveSourceId = (seconds: number) => `live-source-${seconds}`;

export function LiveTranscript({ highlighted }: { highlighted: number | null }) {
  const chunks = CaptureContext.useSelector((s) => chunksAt(s.context.elapsed));
  const { size } = useTranscriptSize();
  const region = useRef<HTMLDivElement>(null);
  // follow new turns unless the reader scrolled up to re-read
  const following = useRef(true);

  useLayoutEffect(() => {
    const el = region.current;
    // a new turn arrived (chunks grew): keep the newest in view
    if (el && chunks > 0 && following.current) el.scrollTop = el.scrollHeight;
  }, [chunks]);

  return (
    <div
      ref={region}
      // a scrollable region must take focus so the keyboard can scroll it
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      role="log"
      aria-label="Live transcript"
      onScroll={(e) => {
        const el = e.currentTarget;
        following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus xl:max-h-[540px]"
    >
      {SAMPLE_CONVERSATION.slice(0, chunks).map((s) => (
        <article
          id={liveSourceId(s.startSeconds)}
          key={s.startSeconds}
          tabIndex={-1}
          aria-label={`${s.speaker}, ${formatTime(s.startSeconds)}`}
          className={cn(
            'mt-6 scroll-mt-6 rounded-lg border p-3 outline-none transition-[background-color,border-color] duration-300 motion-reduce:transition-none',
            highlighted === s.startSeconds
              ? 'border-action/30 bg-action-subtle'
              : 'border-transparent',
          )}
        >
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <Avatar name={s.speaker} index={SPEAKERS.indexOf(s.speaker)} />
            <span className="text-sm font-semibold">{s.speaker}</span>
            <span className="font-mono text-xs tabular-nums text-secondary">
              {formatTime(s.startSeconds)}
            </span>
          </div>
          <p className={cn('max-w-prose [overflow-wrap:anywhere]', transcriptText(size))}>
            {s.text}
          </p>
        </article>
      ))}
    </div>
  );
}
