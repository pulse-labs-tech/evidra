// One passage of the transcript: its time in the gutter, the words at a
// reading measure, and the actions that rise under the pointer (always shown
// on touch). Memoised: the list renders again when the playhead crosses into
// another passage or the search moves, and only the passages whose props
// changed follow it.

import { findMatches, formatTime, type Segment } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Avatar, Badge, Button, cn, Icon } from '@evidra/ui';
import { memo, type ReactNode } from 'react';
import { meetingMessages } from '../messages/meeting';

/** `text` with every match of `query` marked (case and diacritics ignored). */
function Marked({ text, query }: { text: string; query: string }) {
  const ranges = query ? findMatches(text, query) : [];
  if (!ranges.length) return text;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <mark key={start} className="rounded-sm bg-highlight text-ink [box-decoration-break:clone]">
        {text.slice(start, end)}
      </mark>,
    );
    at = end;
  }
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

export const Passage = memo(function Passage({
  segment,
  speaker,
  showSpeaker,
  query,
  active,
  current,
  playable,
  saved,
  textClass,
  onPlay,
  onCopy,
  onSave,
}: {
  segment: Segment;
  /** the speaker as the reader sees it */
  speaker: string;
  /** the first passage of a turn, when the meeting has more than one speaker */
  showSpeaker: boolean;
  /**
   * the search, passed only to a passage it matches (the others keep '' and skip renders);
   * a match is marked `data-hit`, which the list's CSS keeps bright while the rest step back
   */
  query: string;
  /** under the playhead */
  active: boolean;
  /** the search's current match */
  current: boolean;
  /** a recording to play from: the time is a button, else plain text */
  playable: boolean;
  /** already quoted in the meeting's notes */
  saved: boolean;
  textClass: string;
  onPlay: (seconds: number) => void;
  onCopy: (segment: Segment) => void;
  onSave: (segment: Segment) => void;
}) {
  const meeting = useMessages(meetingMessages);
  const t = meeting.transcript;
  const time = formatTime(segment.startSeconds);
  return (
    <article
      id={`segment-${segment.startSeconds}`}
      tabIndex={-1}
      aria-label={`${speaker}, ${time}`}
      aria-current={active ? 'true' : undefined}
      data-hit={query ? '' : undefined}
      className={cn(
        // the right gutter keeps the hover actions clear of the words
        'group/passage relative scroll-my-28 rounded-lg px-4 py-3.5 outline-none [contain-intrinsic-size:auto_6.5rem] [content-visibility:auto] sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-x-4 sm:pr-24',
        'transition-[background-color,color] duration-300 ease-out hover:bg-subtle/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus motion-reduce:transition-none',
        // the playhead's passage: a violet rail at the edge and a faint tint
        'before:absolute before:inset-y-3.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent before:opacity-0 before:transition-opacity before:duration-300 motion-reduce:before:transition-none',
        active && 'bg-accent-subtle/60 before:opacity-100 hover:bg-accent-subtle/60',
        current && !active && 'bg-subtle hover:bg-subtle',
      )}
    >
      {showSpeaker && (
        <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-ink sm:col-start-2">
          <Avatar name={speaker} />
          <span>
            <Marked text={speaker} query={query} />
          </span>
        </p>
      )}
      <div
        className={cn(
          'flex min-h-8 items-center gap-1 pointer-coarse:min-h-11 sm:col-start-1 sm:min-h-7 sm:items-start sm:pointer-coarse:min-h-7',
          showSpeaker && 'sm:row-start-2',
        )}
      >
        {playable ? (
          <Button
            aria-label={t.playFrom(time)}
            onClick={() => onPlay(segment.startSeconds)}
            className={cn(
              'group/time -ml-1.5 min-h-8 gap-1 px-1.5 font-mono text-xs tabular-nums',
              active ? 'font-semibold text-accent hover:text-accent' : 'text-secondary',
            )}
          >
            {time}
            <Icon
              name="play"
              className="h-3 w-3 opacity-0 transition-opacity duration-150 group-hover/time:opacity-100 group-focus-visible/time:opacity-100 motion-reduce:transition-none"
            />
          </Button>
        ) : (
          <time
            dateTime={`PT${segment.startSeconds}S`}
            className="font-mono text-xs tabular-nums text-secondary sm:py-1.5"
          >
            {time}
          </time>
        )}
        {/* saved passages show it at a glance (the button below names it) */}
        {saved && (
          <Icon name="bookmark" weight="duotone" className="h-3.5 w-3.5 text-accent sm:mt-[7px]" />
        )}
      </div>
      <div className={cn('min-w-0 sm:col-start-2', showSpeaker && 'sm:row-start-2')}>
        <p className={cn('max-w-[68ch] text-pretty', textClass)}>
          <Marked text={segment.text} query={query} />
        </p>
        {segment.topic && (
          <div className="mt-2">
            <Badge>{meeting.topics[segment.topic]}</Badge>
          </div>
        )}
      </div>
      {/* under the pointer, or reached with the keyboard; always there on touch */}
      <div className="absolute right-3 top-3 flex items-center gap-0.5 rounded-md border border-line bg-surface p-0.5 opacity-0 shadow-menu transition-opacity duration-150 group-has-[:focus-visible]/passage:opacity-100 group-hover/passage:opacity-100 motion-reduce:transition-none pointer-coarse:top-2 pointer-coarse:border-transparent pointer-coarse:bg-transparent pointer-coarse:opacity-100 pointer-coarse:shadow-none">
        <Button
          icon="copy"
          aria-label={t.copyPassage}
          onClick={() => onCopy(segment)}
          className="pointer-fine:h-8 pointer-fine:min-h-8 pointer-fine:w-8"
        />
        <Button
          icon="bookmark"
          iconWeight={saved ? 'duotone' : 'regular'}
          aria-label={saved ? t.inNotes : t.saveToNotes}
          onClick={() => onSave(segment)}
          className={cn(
            'pointer-fine:h-8 pointer-fine:min-h-8 pointer-fine:w-8',
            saved && 'text-accent hover:text-accent',
          )}
        />
      </div>
    </article>
  );
});
