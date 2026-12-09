// The transcript. Search marks every passage that matches (case and
// diacritics ignored, so "hop" finds "họp") and steps through them, leaving the
// rest in place, stepped back, for context. The speaker and topic filters hide
// what they leave out. While the recording plays, the passage under the
// playhead is marked and followed; each passage can be copied or quoted into
// the notes with its time.

import {
  appendNote,
  foldText,
  formatTime,
  noteLine,
  segmentAt,
  type Segment,
  TopicSchema,
} from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import {
  Badge,
  Button,
  cn,
  EASE_OUT_EXPO,
  field,
  Heading,
  Icon,
  Input,
  reducedMotion,
  Select,
} from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import { queries, useLogActivity, useSaveNotes } from '../data/queries';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';
import { transcriptText, useTranscriptSize } from '../shell/transcript-size';
import { useUiActions } from '../shell/ui-state';
import type { DetailTab } from './tabs';
import { Passage } from './transcript-passage';
import { bringIntoView, useFollowPlayhead } from './use-follow-playhead';
import { type Playback, usePlaybackValue } from './use-playback';

// the filters' "everything" choice; a real speaker or topic is never empty
const ALL = '';

/** A cited passage lands: a violet outline that holds, then fades (outside React). */
function flash(element: HTMLElement) {
  if (reducedMotion()) return;
  const accent = getComputedStyle(element).getPropertyValue('--color-accent').trim();
  element.animate(
    [
      { boxShadow: `inset 0 0 0 2px ${accent}` },
      { boxShadow: `inset 0 0 0 2px ${accent}`, offset: 0.35 },
      { boxShadow: 'inset 0 0 0 2px transparent' },
    ],
    { duration: 1800, easing: EASE_OUT_EXPO },
  );
}

/** "[02:34] …", the way a passage is copied or saved to the notes: no one is named */
const quote = (s: Segment) => noteLine(s.startSeconds, s.text);

export function TranscriptTab({
  meetingId,
  segments,
  playback,
  citedAt,
  returnTo,
  onReturn,
  showHeader = true,
  listClassName,
}: {
  meetingId: string;
  segments: Segment[];
  playback: Playback;
  citedAt: number | undefined;
  returnTo: DetailTab | undefined;
  onReturn: () => void;
  /** false when the screen already titles the transcript (the review layout) */
  showHeader?: boolean;
  /** the passages' own scroll box, when the screen gives them one (the toolbar stays put) */
  listClassName?: string;
}) {
  const meeting = useMessages(meetingMessages);
  const t = meeting.transcript;
  const common = useMessages(commonMessages);
  const services = useServices();
  const { notify } = useUiActions();
  const [query, setQuery] = useState('');
  const [speaker, setSpeaker] = useState(ALL);
  const [topic, setTopic] = useState(ALL);
  /** which match the search is on */
  const [cursor, setCursor] = useState(0);
  const searchField = useRef<HTMLInputElement>(null);
  const { data: notes = '' } = useQuery(queries.notes(services, meetingId));
  // the mutate functions are stable (the hooks' results are new objects every render),
  // so the per-passage handlers below keep the memoised passages from re-rendering
  const { mutate: saveNotes } = useSaveNotes(meetingId);
  const { mutate: logActivity } = useLogActivity();
  const { size } = useTranscriptSize();

  // a citation lands here: clear what could hide it (during render), then
  // centre the cited passage once it is painted, focus it and flash it
  const [landedAt, setLandedAt] = useState(citedAt);
  if (citedAt !== landedAt) {
    setLandedAt(citedAt);
    setQuery('');
    setSpeaker(ALL);
    setTopic(ALL);
  }
  useEffect(() => {
    if (citedAt === undefined) return;
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById(`segment-${citedAt}`);
      if (!element) return;
      element.focus({ preventScroll: true });
      bringIntoView(citedAt, true);
      flash(element);
    });
    return () => cancelAnimationFrame(frame);
  }, [citedAt]);

  // the search runs on a deferred copy, so typing never waits for the list
  const searched = useDeferredValue(query.trim());
  const [seenSearch, setSeenSearch] = useState(searched);
  if (searched !== seenSearch) {
    setSeenSearch(searched);
    setCursor(0);
  }

  /** how a passage was saved before (with the speaker), still found in older notes */
  const oldQuote = (s: Segment) =>
    `[${formatTime(s.startSeconds)}] ${common.speaker(s.speaker)}: ${s.text}`;
  const inNotes = (s: Segment) => notes.includes(quote(s)) || notes.includes(oldQuote(s));

  const speakers = [...new Set(segments.map((s) => s.speaker))];
  // on-device transcripts have no topics yet: no filter to offer
  const hasTopics = segments.some((s) => s.topic);
  const shown = segments.filter(
    (s) => (speaker === ALL || s.speaker === speaker) && (topic === ALL || s.topic === topic),
  );
  // folded once per transcript, so each keystroke is a plain substring test
  const foldedText = new Map(segments.map((s) => [s, foldText(s.text)]));
  const needle = foldText(searched);
  const matches = needle
    ? shown.filter(
        (s) =>
          foldedText.get(s)!.includes(needle) ||
          foldText(common.speaker(s.speaker)).includes(needle),
      )
    : [];
  const matched = new Set(matches);
  const at = matches.length ? Math.min(cursor, matches.length - 1) : -1;
  const currentMatch = matches[at];

  const playable = !usePlaybackValue(playback, (s) => s.failed);
  const playing = usePlaybackValue(playback, (s) => s.playing);
  // the passage under the playhead, once there is a playhead (playing, or moved
  // off the start); changes a few times a minute, not every tick
  const activeStart = usePlaybackValue(playback, (s) => {
    if (s.failed || (!s.playing && s.position === 0)) return -1;
    const index = segmentAt(segments, s.position);
    return index < 0 ? -1 : segments[index]!.startSeconds;
  });
  const activeShown = shown.some((s) => s.startSeconds === activeStart);
  const { away, resume } = useFollowPlayhead(activeShown ? activeStart : -1, playing);

  // a new search (or filter) result: bring its first match into view
  const firstMatch = matches[0]?.startSeconds ?? -1;
  useEffect(() => {
    if (firstMatch >= 0) bringIntoView(firstMatch);
  }, [firstMatch]);

  const step = (delta: number) => {
    if (!matches.length) return;
    const next = (at + delta + matches.length) % matches.length;
    setCursor(next);
    bringIntoView(matches[next]!.startSeconds, true);
  };

  // (nothing but the write inside try: React Compiler skips a component with a
  // conditional in a try block, and this one must stay memoised)
  const copyText = async (text: string, done: string) => {
    let copied = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      copied = false;
    }
    notify(copied ? done : t.noClipboard);
  };
  // copies what the reader is looking at (the matches, else what the filters
  // leave), one "02:34 …" line per passage
  const copyTranscript = (list: Segment[]) =>
    void copyText(
      list.map((s) => `${formatTime(s.startSeconds)} ${s.text}`).join('\n'),
      list.length === segments.length ? t.copied : t.copiedSome(list.length, segments.length),
    );
  const copyPassage = (s: Segment) => void copyText(quote(s), t.passageCopied);
  const saveToNotes = (s: Segment) => {
    const line = quote(s);
    if (inNotes(s)) return notify(t.alreadyInNotes);
    saveNotes(appendNote(notes, line));
    logActivity({ meetingId, message: t.logged(formatTime(s.startSeconds)) });
    notify(t.savedToNotes);
  };
  const playFrom = (seconds: number) => {
    playback.seek(seconds);
    playback.play();
  };
  const copied = needle ? matches : shown;

  return (
    <>
      {showHeader && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Heading className="flex-1">{t.title}</Heading>
          <Badge icon="file">{meeting.originalSource}</Badge>
        </div>
      )}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-full flex-1 sm:min-w-56">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary"
          />
          <Input
            ref={searchField}
            type="search"
            enterKeyHint="search"
            aria-label={t.search}
            placeholder={t.search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                step(e.shiftKey ? -1 : 1);
              } else if (e.key === 'Escape' && query) {
                e.preventDefault();
                e.stopPropagation();
                setQuery('');
              }
            }}
            className={cn(
              'w-full pl-9 [&::-webkit-search-cancel-button]:appearance-none',
              query && 'pr-32',
            )}
          />
          {query && (
            <div className="absolute inset-y-0 right-1 flex items-center">
              <span
                aria-hidden="true"
                className="whitespace-nowrap px-1.5 font-mono text-xs tabular-nums text-secondary"
              >
                {matches.length ? t.matchCount(at + 1, matches.length) : t.noMatches}
              </span>
              <Button
                icon="chevron"
                aria-label={t.previousMatch}
                disabled={!matches.length}
                onClick={() => step(-1)}
                className="h-8 min-h-8 w-8 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:-rotate-90"
              />
              <Button
                icon="chevron"
                aria-label={t.nextMatch}
                disabled={!matches.length}
                onClick={() => step(1)}
                className="h-8 min-h-8 w-8 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:rotate-90"
              />
              <Button
                icon="close"
                aria-label={t.clearSearch}
                onClick={() => {
                  setQuery('');
                  searchField.current?.focus();
                }}
                className="h-8 min-h-8 w-8 [&_svg]:h-4 [&_svg]:w-4"
              />
            </div>
          )}
          <span role="status" className="sr-only">
            {searched ? t.matchStatus(at + 1, matches.length) : ''}
          </span>
        </div>
        {/* speakers are not identified on device yet: one "Speaker", nothing to filter */}
        {speakers.length > 1 && (
          <Select
            aria-label={t.filterSpeaker}
            className={field}
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
          >
            <option value={ALL}>{t.allSpeakers}</option>
            {speakers.map((s) => (
              <option key={s} value={s}>
                {common.speaker(s)}
              </option>
            ))}
          </Select>
        )}
        {hasTopics && (
          <Select
            aria-label={t.filterTopic}
            className={field}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          >
            <option value={ALL}>{t.allTopics}</option>
            {TopicSchema.options.map((o) => (
              <option key={o} value={o}>
                {meeting.topics[o]}
              </option>
            ))}
          </Select>
        )}
        <Button
          variant="secondary"
          icon="copy"
          disabled={!copied.length}
          onClick={() => copyTranscript(copied)}
        >
          {t.copy}
        </Button>
      </div>
      {shown.length < segments.length && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-md bg-subtle py-1 pl-3 pr-1 text-sm text-secondary">
          <span>{t.filtered(shown.length, segments.length)}</span>
          <Button
            className="min-h-8 text-ink"
            onClick={() => {
              setSpeaker(ALL);
              setTopic(ALL);
            }}
          >
            {t.showAll}
          </Button>
        </div>
      )}
      {returnTo && citedAt !== undefined && (
        <div className="mb-3 flex items-center justify-between gap-3 border-b border-line pb-3 text-sm text-secondary">
          <span>{t.sourceOpened(formatTime(citedAt))}</span>
          <Button onClick={onReturn}>{t.backTo(meeting.tabs[returnTo])}</Button>
        </div>
      )}
      {/* What the reader is not looking at steps back: while searching, the passages it
          did not find; while playing, those not under the playhead. Done in CSS on the
          list, so starting a search or pressing play re-renders no passage. */}
      <section
        aria-label={t.passages}
        data-searching={needle ? '' : undefined}
        data-playing={!needle && playing && activeShown ? '' : undefined}
        className={cn(
          // rows carry their own inset (px-4), so the words line up with the title above
          'relative -mx-4 [scrollbar-gutter:stable]',
          '[&[data-playing]>article:not([aria-current])]:text-secondary [&[data-searching]>article:not([data-hit])]:text-secondary',
          listClassName,
        )}
      >
        {shown.map((s, i) => {
          const hit = matched.has(s);
          return (
            <Passage
              key={s.startSeconds}
              segment={s}
              speaker={common.speaker(s.speaker)}
              showSpeaker={speakers.length > 1 && (i === 0 || shown[i - 1]!.speaker !== s.speaker)}
              query={hit ? searched : ''}
              active={s.startSeconds === activeStart}
              current={s === currentMatch}
              playable={playable}
              saved={inNotes(s)}
              textClass={transcriptText(size)}
              onPlay={playFrom}
              onCopy={copyPassage}
              onSave={saveToNotes}
            />
          );
        })}
        {!shown.length && <p className="py-8 text-center text-sm text-secondary">{t.noMatch}</p>}
        {away && (
          <div className="pointer-events-none sticky bottom-20 z-10 flex justify-center pt-2 md:bottom-4">
            <Button
              variant="tonal"
              onClick={resume}
              className="pointer-events-auto rounded-full px-4 shadow-menu transition-[opacity,translate,background-color,scale] duration-300 starting:translate-y-2 starting:opacity-0"
            >
              {t.follow}
            </Button>
          </div>
        )}
      </section>
      <p className="border-t border-line py-3 text-xs text-secondary">
        {t.footer(segments.length)}
      </p>
    </>
  );
}
