// The meeting's overview: the AI summary (editable, versioned) once one exists;
// until then, what is known for certain about the on-device transcript.

import {
  formatTime,
  INTL_TAGS,
  isOnDeviceMeeting,
  languageName,
  type Meeting,
  type Segment,
  UPLOADED_TAG,
} from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Badge, Button, field, Heading } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { queries, useSaveSummary } from '../data/queries';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';
import { Citation } from './citation';

export function OverviewTab({
  meeting,
  segments,
  onCite,
}: {
  meeting: Meeting;
  segments: Segment[];
  onCite: (seconds: number) => void;
}) {
  const t = useMessages(meetingMessages).overview;
  const common = useMessages(commonMessages);
  const meetingId = meeting.id;
  const services = useServices();
  const { data: summary } = useSuspenseQuery(queries.summary(services, meetingId));
  const save = useSaveSummary(meetingId);
  const [draft, setDraft] = useState<string | null>(null);

  if (!summary) {
    return isOnDeviceMeeting(meeting) ? (
      <TranscriptFacts meeting={meeting} segments={segments} onCite={onCite} />
    ) : (
      <p className="py-8 text-center text-sm text-secondary">{t.pending}</p>
    );
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Heading className="flex-1">{t.summaryTitle}</Heading>
        <Badge tone="accent" icon="summary">
          {summary.editedByUser ? t.editedByYou : t.generated}
        </Badge>
      </div>
      {draft !== null ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(draft, { onSuccess: () => setDraft(null) });
          }}
        >
          <textarea
            aria-label={t.editLabel}
            className={`${field} min-h-40 w-full py-3 text-base leading-7`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="mt-3 flex gap-2">
            <Button type="submit" variant="primary" disabled={save.isPending || !draft.trim()}>
              {t.saveSummary}
            </Button>
            <Button type="button" onClick={() => setDraft(null)}>
              {common.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <>
          {/* the summary is the feature: a tinted block (its citations come with the AI model) */}
          <p className="rounded-lg border border-accent/20 bg-accent-subtle p-4 text-base leading-7">
            {summary.text}
          </p>
          <Button icon="file" onClick={() => setDraft(summary.text)} className="mt-2">
            {t.edit}
          </Button>
        </>
      )}
      <p className="mt-6 border-t border-line pt-4 text-xs text-secondary">
        {t.version(summary.version, summary.editedByUser)}
      </p>
    </>
  );
}

const wordCount = (text: string) => text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;

/** What is known for certain about an on-device transcript, until AI summaries exist. */
function TranscriptFacts({
  meeting,
  segments,
  onCite,
}: {
  meeting: Meeting;
  segments: Segment[];
  onCite: (seconds: number) => void;
}) {
  const t = useMessages(meetingMessages).overview;
  const locale = useLocale();
  // segment times mark where speech starts and ends: their sum is the time someone spoke
  const speech = segments.reduce(
    (total, s) => total + Math.max(0, (s.endSeconds ?? s.startSeconds) - s.startSeconds),
    0,
  );
  const words = segments.reduce((total, s) => total + wordCount(s.text), 0);
  const first = segments[0];
  const facts = [
    [t.facts.speech, formatTime(speech)],
    [t.facts.passages, String(segments.length)],
    [t.facts.words, words.toLocaleString(INTL_TAGS[locale])],
    // the language the engine decoded in; sample meetings, made without one, are in the app's
    [t.facts.language, meeting.language ? languageName(meeting.language, locale) : t.language],
  ];
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Heading className="flex-1">{t.title}</Heading>
        <Badge icon={meeting.tag === UPLOADED_TAG ? 'upload' : 'mic'}>
          {meeting.tag === UPLOADED_TAG ? t.uploaded : t.recorded}
        </Badge>
      </div>
      {/* one ruled strip, not four boxes: the figures read as one record */}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0 bg-surface p-4">
            <dt className="text-xs text-secondary">{label}</dt>
            {/* the panel is narrow: a long value (a language's name) ends in an ellipsis */}
            <dd className="mt-1 truncate font-mono text-lg tabular-nums" title={String(value)}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {first && (
        <>
          <Heading level={3} className="mt-7">
            {t.howItStarts}
          </Heading>
          <p className="mt-3 max-w-prose text-base leading-7">
            “{first.text}”{' '}
            <Citation seconds={first.startSeconds} segments={segments} onOpen={onCite} />
          </p>
        </>
      )}
      <p className="mt-6 border-t border-line pt-4 text-xs leading-5 text-secondary">
        {t.footnote}
      </p>
    </>
  );
}
