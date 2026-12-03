// Transcript with search (highlighted), speaker and topic filters, the active
// segment following the playhead, and "save to notes" per segment.

import { formatTime, type Segment, TopicSchema } from '@evidra/core';
import { Avatar, Badge, Button, field, Heading, Icon, Input, Select } from '@evidra/ui';
import { useEffect, useState } from 'react';
import { useLogActivity, useSaveNotes, queries } from '../data/queries';
import { useQuery } from '@tanstack/react-query';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { transcriptText, useTranscriptSize } from '../shell/transcript-size';
import { DETAIL_TABS, type DetailTab } from './tabs';
import { type Playback, usePlaybackValue } from './use-playback';

const ALL_SPEAKERS = 'All speakers';
const ALL_TOPICS = 'All topics';
const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function Highlighted({ text, query }: { text: string; query: string }) {
  if (!query) return text;
  return text.split(new RegExp(`(${escapeRegExp(query)})`, 'gi')).map((part, i) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={i} className="bg-highlight text-ink">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function TranscriptTab({
  meetingId,
  segments,
  playback,
  citedAt,
  returnTo,
  onReturn,
  showHeader = true,
}: {
  meetingId: string;
  segments: Segment[];
  playback: Playback;
  citedAt: number | undefined;
  returnTo: DetailTab | undefined;
  onReturn: () => void;
  /** false when the screen already titles the transcript (the review layout) */
  showHeader?: boolean;
}) {
  const services = useServices();
  const { notify } = useUiActions();
  const [query, setQuery] = useState('');
  const [speaker, setSpeaker] = useState(ALL_SPEAKERS);
  const [topic, setTopic] = useState(ALL_TOPICS);
  const { data: notes = '' } = useQuery(queries.notes(services, meetingId));
  const saveNotes = useSaveNotes(meetingId);
  const logActivity = useLogActivity();
  const { size } = useTranscriptSize();

  // a citation lands here: clear filters that could hide it (during render),
  // then focus the cited segment once it is painted
  const [landedAt, setLandedAt] = useState(citedAt);
  if (citedAt !== landedAt) {
    setLandedAt(citedAt);
    setQuery('');
    setSpeaker(ALL_SPEAKERS);
    setTopic(ALL_TOPICS);
  }
  useEffect(() => {
    if (citedAt === undefined) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(`segment-${citedAt}`)?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [citedAt]);

  // copies what is shown, so a search or filter narrows what is copied
  const copyTranscript = async (list: Segment[]) => {
    const text = list
      .map((s) => `[${formatTime(s.startSeconds)}] ${s.speaker}: ${s.text}`)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      notify(
        list.length === segments.length
          ? 'Transcript copied to clipboard'
          : `${list.length} of ${segments.length} passages copied`,
      );
    } catch {
      notify('Clipboard is unavailable. Use Export to save the transcript as a file.');
    }
  };

  const speakers = [ALL_SPEAKERS, ...new Set(segments.map((s) => s.speaker))];
  // on-device transcripts have no topics yet: no filter to offer
  const hasTopics = segments.some((s) => s.topic);
  const visible = segments.filter(
    (s) =>
      (speaker === ALL_SPEAKERS || s.speaker === speaker) &&
      (topic === ALL_TOPICS || s.topic === topic) &&
      `${s.text} ${s.speaker}`.toLowerCase().includes(query.toLowerCase()),
  );
  // the segment under the playhead; changes a few times a minute, not every tick
  const activeStart = usePlaybackValue(playback, ({ position }) => {
    for (let i = segments.length - 1; i >= 0; i--) {
      const start = segments[i]!.startSeconds;
      if (position >= start) return start;
    }
    return -1;
  });

  return (
    <>
      {showHeader && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Heading className="flex-1">Transcript</Heading>
          <Badge icon="file">Original source</Badge>
        </div>
      )}
      <div className="mb-5 flex flex-wrap gap-2">
        <Input
          aria-label="Search transcript"
          placeholder="Search transcript"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-full flex-1 sm:min-w-48"
        />
        {/* speakers are not identified on device yet: one "Speaker", nothing to filter */}
        {speakers.length > 2 && (
          <Select
            aria-label="Filter speaker"
            className={field}
            value={speaker}
            onChange={(e) => setSpeaker(e.target.value)}
          >
            {speakers.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        )}
        {hasTopics && (
          <Select
            aria-label="Filter topic"
            className={field}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          >
            {[ALL_TOPICS, ...TopicSchema.options].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        )}
        <Button
          variant="secondary"
          icon="file"
          disabled={!visible.length}
          onClick={() => void copyTranscript(visible)}
        >
          Copy
        </Button>
      </div>
      {returnTo && citedAt !== undefined && (
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3 text-sm text-secondary">
          <span>Source opened at {formatTime(citedAt)}</span>
          <Button onClick={onReturn}>← Back to {DETAIL_TABS[returnTo]}</Button>
        </div>
      )}
      {visible.map((s) => {
        const active = s.startSeconds === activeStart;
        return (
          <article
            id={`segment-${s.startSeconds}`}
            tabIndex={-1}
            aria-label={`${s.speaker}, ${formatTime(s.startSeconds)}`}
            aria-current={active ? 'true' : undefined}
            key={s.startSeconds}
            className={`mb-3 rounded-lg border p-4 outline-none transition-[background-color,border-color,box-shadow] duration-300 focus:ring-2 focus:ring-focus/50 motion-reduce:transition-none ${active ? 'border-action/30 bg-action-subtle' : 'border-transparent'}`}
          >
            <div className="mb-3 flex items-center gap-2.5">
              {/* one colour per speaker, not per passage */}
              <Avatar name={s.speaker} index={speakers.indexOf(s.speaker) - 1} />
              <span className="text-sm font-semibold">{s.speaker}</span>
              <Button
                aria-label={`Play from ${formatTime(s.startSeconds)}`}
                className="ml-auto font-mono text-xs text-action"
                onClick={() => {
                  playback.seek(s.startSeconds);
                  playback.play();
                }}
              >
                {formatTime(s.startSeconds)} <Icon name="play" className="h-3.5 w-3.5" />
              </Button>
            </div>
            <p className={`max-w-prose ${transcriptText(size)}`}>
              <Highlighted text={s.text} query={query} />
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {s.topic && <Badge>{s.topic}</Badge>}
              <Button
                icon="bookmark"
                className="text-xs"
                onClick={() => {
                  const line = `[${formatTime(s.startSeconds)}] ${s.speaker}: ${s.text}`;
                  saveNotes.mutate(notes ? `${notes}\n${line}` : line);
                  logActivity.mutate({
                    meetingId,
                    message: `Source bookmarked at ${formatTime(s.startSeconds)}`,
                  });
                  notify('Source saved to your notes');
                }}
              >
                Save to notes
              </Button>
            </div>
          </article>
        );
      })}
      {!visible.length && (
        <p className="py-8 text-center text-sm text-secondary">
          Nothing in the transcript matches these filters.
        </p>
      )}
      <p className="mt-5 border-t border-line pt-4 text-xs text-secondary">
        Original timestamps preserved · {segments.length} source segments
      </p>
    </>
  );
}
