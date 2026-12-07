// Transcript with search (highlighted), speaker and topic filters, the active
// segment following the playhead, and "save to notes" per segment.

import { formatTime, type Segment, TopicSchema } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Avatar, Badge, Button, field, Heading, Icon, Input, Select } from '@evidra/ui';
import { useEffect, useState } from 'react';
import { useLogActivity, useSaveNotes, queries } from '../data/queries';
import { useQuery } from '@tanstack/react-query';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { transcriptText, useTranscriptSize } from '../shell/transcript-size';
import type { DetailTab } from './tabs';
import { type Playback, usePlaybackValue } from './use-playback';

// the filters' "everything" choice; a real speaker or topic is never empty
const ALL = '';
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
  const meeting = useMessages(meetingMessages);
  const t = meeting.transcript;
  const common = useMessages(commonMessages);
  const services = useServices();
  const { notify } = useUiActions();
  const [query, setQuery] = useState('');
  const [speaker, setSpeaker] = useState(ALL);
  const [topic, setTopic] = useState(ALL);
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
    setSpeaker(ALL);
    setTopic(ALL);
  }
  useEffect(() => {
    if (citedAt === undefined) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById(`segment-${citedAt}`)?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [citedAt]);

  /** "[02:34] Minh: …", the way a passage is copied or saved: speaker as the reader sees it */
  const quote = (s: Segment) =>
    `[${formatTime(s.startSeconds)}] ${common.speaker(s.speaker)}: ${s.text}`;

  // copies what is shown, so a search or filter narrows what is copied
  const copyTranscript = async (list: Segment[]) => {
    try {
      await navigator.clipboard.writeText(list.map(quote).join('\n\n'));
      notify(
        list.length === segments.length ? t.copied : t.copiedSome(list.length, segments.length),
      );
    } catch {
      notify(t.noClipboard);
    }
  };

  const speakers = [...new Set(segments.map((s) => s.speaker))];
  // on-device transcripts have no topics yet: no filter to offer
  const hasTopics = segments.some((s) => s.topic);
  const visible = segments.filter(
    (s) =>
      (speaker === ALL || s.speaker === speaker) &&
      (topic === ALL || s.topic === topic) &&
      `${s.text} ${common.speaker(s.speaker)}`.toLowerCase().includes(query.toLowerCase()),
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
          <Heading className="flex-1">{t.title}</Heading>
          <Badge icon="file">{meeting.originalSource}</Badge>
        </div>
      )}
      <div className="mb-5 flex flex-wrap gap-2">
        <Input
          aria-label={t.search}
          placeholder={t.search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-full flex-1 sm:min-w-48"
        />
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
          icon="file"
          disabled={!visible.length}
          onClick={() => void copyTranscript(visible)}
        >
          {t.copy}
        </Button>
      </div>
      {returnTo && citedAt !== undefined && (
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3 text-sm text-secondary">
          <span>{t.sourceOpened(formatTime(citedAt))}</span>
          <Button onClick={onReturn}>{t.backTo(meeting.tabs[returnTo])}</Button>
        </div>
      )}
      {visible.map((s) => {
        const active = s.startSeconds === activeStart;
        const name = common.speaker(s.speaker);
        return (
          <article
            id={`segment-${s.startSeconds}`}
            tabIndex={-1}
            aria-label={`${name}, ${formatTime(s.startSeconds)}`}
            aria-current={active ? 'true' : undefined}
            key={s.startSeconds}
            className={`mb-3 rounded-lg border p-4 outline-none transition-[background-color,border-color,box-shadow] duration-300 focus:ring-2 focus:ring-focus/50 motion-reduce:transition-none ${active ? 'border-accent/30 bg-accent-subtle' : 'border-transparent'}`}
          >
            <div className="mb-3 flex items-center gap-2.5">
              <Avatar name={name} />
              <span className="text-sm font-semibold">{name}</span>
              <Button
                aria-label={t.playFrom(formatTime(s.startSeconds))}
                className="ml-auto font-mono text-xs text-accent hover:text-accent"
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
              {s.topic && <Badge>{meeting.topics[s.topic]}</Badge>}
              <Button
                icon="bookmark"
                className="text-xs"
                onClick={() => {
                  saveNotes.mutate(notes ? `${notes}\n${quote(s)}` : quote(s));
                  logActivity.mutate({
                    meetingId,
                    message: t.logged(formatTime(s.startSeconds)),
                  });
                  notify(t.savedToNotes);
                }}
              >
                {t.saveToNotes}
              </Button>
            </div>
          </article>
        );
      })}
      {!visible.length && <p className="py-8 text-center text-sm text-secondary">{t.noMatch}</p>}
      <p className="mt-5 border-t border-line pt-4 text-xs text-secondary">
        {t.footer(segments.length)}
      </p>
    </>
  );
}
