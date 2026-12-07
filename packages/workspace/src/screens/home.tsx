// Home: where you are (today, this week in one line), what is running now (a
// recording, a transcription), what needs you, and the meetings themselves: the
// latest one large, opened on its own first words, the ones before it in a list.
// Every element orients, reports a state or leads to an action; nothing moves
// except what is in flight (the on-air dot while recording).

import {
  formatDate,
  formatDuration,
  formatMeetingDate,
  formatTime,
  type Meeting,
  needsAttention,
  thisWeek,
} from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import {
  Button,
  buttonClass,
  cardLink,
  chevronNudge,
  cn,
  coverLink,
  Heading,
  Icon,
  listRow,
  MeetingCover,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { CaptureClock, CaptureProgressValue } from '../capture/capture-clock';
import { useCaptureStatus } from '../capture/capture-context';
import { EmptyMeetings } from '../components/empty-meetings';
import { SpeechModelReminder, StartActions } from '../components/start-meeting';
import { queries } from '../data/queries';
import { sourceGlyph } from '../meeting/source-glyph';
import { commonMessages } from '../messages/common';
import { homeMessages } from '../messages/home';
import { shellMessages } from '../messages/shell';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // the latest meeting opens on its first words: load them with the page, so
  // the quote is there on the first paint and nothing shifts under it
  loader: async ({ context: { queryClient, services } }) => {
    const meetings = await queryClient.ensureQueryData(queries.meetings(services));
    if (meetings[0]) await queryClient.ensureQueryData(queries.segments(services, meetings[0].id));
  },
  component: HomeScreen,
});

/** meetings listed beside the latest one */
const EARLIER = 5;

function HomeScreen() {
  const t = useMessages(homeMessages);
  const locale = useLocale();
  const services = useServices();
  const { openDialog } = useUiActions();
  const capture = useCaptureStatus();
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
  const recorder = services.platform.recorder;
  // read once per visit: Home is a glance, not a clock
  const [now] = useState(() => new Date());
  const week = thisWeek(meetings, now);
  const [latest, ...rest] = meetings;
  const open = needsAttention(actionItems);
  // the meeting the first item needing an owner or a date belongs to
  const firstOpen = actionItems.find((a) => !a.done && (!a.owner || !a.due));
  const openMeeting = meetings.find((m) => m.id === firstOpen?.meetingId);
  // the Record button waits while a meeting is still being transcribed
  const busyProcessing = capture.processing && !capture.ready && !capture.failed;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 border-b border-line pb-8">
        <div className="min-w-0">
          <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
            {formatDate(now, locale, 'weekday')}, <br />
            <span className="text-secondary">{formatDate(now, locale, 'longDate')}</span>
          </h1>
          <p className="mt-4 text-sm leading-6 text-secondary">
            {week.count > 0
              ? t.weekSummary(week.count, formatDuration(week.minutes, locale))
              : meetings.length > 0
                ? t.noMeetingsThisWeek
                : recorder
                  ? t.introDevice
                  : t.introBrowser}
          </p>
        </div>
        <StartActions />
      </header>

      <SpeechModelReminder />
      <InFlight />

      {open > 0 && openMeeting && (
        <Link
          to="/meetings/$meetingId"
          params={{ meetingId: openMeeting.id }}
          search={{ tab: 'actions' }}
          className={cn(cardLink, 'group mt-6 flex items-center gap-4 p-5')}
        >
          <span className="rounded-md bg-warning-subtle p-2.5 text-warning">
            <Icon name="users" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-ink">{t.openItems(open)}</span>
            <span className="mt-1 block truncate text-sm text-secondary">{openMeeting.title}</span>
          </span>
          <Icon name="chevron" className={chevronNudge} />
        </Link>
      )}

      {latest ? (
        <div className="mt-10 grid gap-12 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:gap-14">
          <Latest meeting={latest} />
          {rest.length > 0 && <Earlier meetings={rest.slice(0, EARLIER)} total={meetings.length} />}
        </div>
      ) : (
        <EmptyMeetings title={t.empty.title} className="mt-10">
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-secondary">
            {recorder ? t.empty.device : t.empty.browser}
          </p>
        </EmptyMeetings>
      )}

      {!capture.recording && !busyProcessing && recorder && (
        <Button
          variant="primary"
          icon="mic"
          onClick={() => openDialog({ id: 'new-meeting', method: 'record' })}
          className="fixed bottom-24 right-4 z-30 min-h-14 rounded-lg px-5 shadow-menu md:hidden"
        >
          {t.record}
        </Button>
      )}
    </>
  );
}

/** A recording or a transcription in progress: the one thing on Home that moves. */
function InFlight() {
  const t = useMessages(homeMessages);
  const shell = useMessages(shellMessages);
  const common = useMessages(commonMessages);
  const capture = useCaptureStatus();
  const { openDialog } = useUiActions();
  if (capture.recording)
    return (
      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-line bg-surface p-4">
        <span
          aria-hidden="true"
          className={cn(
            'h-2.5 w-2.5 shrink-0 rounded-full',
            capture.paused ? 'bg-secondary' : 'bg-danger motion-safe:animate-pulse',
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {capture.title || common.untitledMeeting}
          </span>
          <span className="text-xs text-secondary">
            {capture.paused ? shell.paused : shell.recording} ·{' '}
            <CaptureClock className="font-mono tabular-nums" />
          </span>
        </span>
        <Link to="/capture/live" className={buttonClass('primary')}>
          {shell.returnToRecording}
        </Link>
      </div>
    );
  if (!capture.processing) return null;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-line bg-surface p-4">
      <Icon
        name={capture.failed ? 'warning' : capture.ready ? 'check' : 'file'}
        className={cn(
          'shrink-0',
          capture.failed ? 'text-warning' : capture.ready ? 'text-success' : 'text-secondary',
        )}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {capture.title || common.yourMeeting}
        </span>
        <span className="text-xs text-secondary">
          {capture.failed ? (
            t.inFlight.stopped
          ) : capture.ready ? (
            t.inFlight.ready
          ) : (
            <>
              {t.inFlight.transcribing} ·{' '}
              <span className="font-mono tabular-nums">
                <CaptureProgressValue />%
              </span>
            </>
          )}
        </span>
      </span>
      <Button
        variant="secondary"
        className="group"
        onClick={() => openDialog({ id: 'processing' })}
      >
        {capture.failed
          ? t.inFlight.seeWhy
          : capture.ready
            ? t.inFlight.viewResult
            : t.inFlight.viewProgress}
        <Icon name="arrow" className={chevronNudge} />
      </Button>
    </div>
  );
}

/** The newest meeting, large, opened on the first thing said in it. */
function Latest({ meeting }: { meeting: Meeting }) {
  const t = useMessages(homeMessages);
  const common = useMessages(commonMessages);
  const locale = useLocale();
  const services = useServices();
  const { data: segments } = useSuspenseQuery(queries.segments(services, meeting.id));
  const first = segments.find((s) => s.text.trim());
  return (
    <section aria-labelledby="latest-meeting" className="min-w-0">
      <Link to="/meetings/$meetingId" params={{ meetingId: meeting.id }} className={coverLink}>
        <span className="relative block aspect-[16/9] overflow-hidden rounded-2xl border border-line bg-subtle">
          <MeetingCover
            seed={meeting.id}
            className="transition-transform duration-500 ease-out-expo group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        </span>
        <span className="mt-5 flex items-center gap-2 text-sm text-secondary">
          <Icon name={sourceGlyph(meeting.tag)} className="h-4 w-4" />
          {formatMeetingDate(meeting.startedAt, locale)} ·{' '}
          {formatDuration(meeting.durationMinutes, locale)}
        </span>
        <span
          id="latest-meeting"
          className="mt-2 block text-balance text-2xl font-semibold leading-tight tracking-[-0.025em] text-ink decoration-line-strong underline-offset-[6px] group-hover:underline sm:text-3xl"
        >
          {meeting.title}
        </span>
      </Link>
      {first && (
        <figure className="mt-6 border-l-2 border-line-strong pl-5">
          <blockquote className="text-pretty text-lg leading-8 text-ink sm:text-xl sm:leading-9">
            “{first.text.trim()}”
          </blockquote>
          <figcaption className="mt-2 text-sm text-secondary">
            {t.quoteAt(common.speaker(first.speaker))}{' '}
            <Link
              to="/meetings/$meetingId"
              params={{ meetingId: meeting.id }}
              search={{ tab: 'transcript', t: first.startSeconds }}
              className="rounded-sm font-mono tabular-nums text-accent underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
            >
              {formatTime(first.startSeconds)}
            </Link>
          </figcaption>
        </figure>
      )}
    </section>
  );
}

function Earlier({ meetings, total }: { meetings: Meeting[]; total: number }) {
  const t = useMessages(homeMessages);
  const locale = useLocale();
  return (
    <section aria-labelledby="earlier-meetings" className="min-w-0">
      <Heading className="mb-3" level={2}>
        <span id="earlier-meetings">{t.earlier}</span>
      </Heading>
      <ol className="divide-y divide-line border-y border-line">
        {meetings.map((m) => (
          <li key={m.id}>
            <Link
              to="/meetings/$meetingId"
              params={{ meetingId: m.id }}
              className={cn(listRow, 'group flex items-center gap-3 rounded-md px-2 py-3')}
            >
              <span
                aria-hidden="true"
                className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-md border border-line"
              >
                <MeetingCover seed={m.id} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-ink">{m.title}</span>
                <span className="mt-0.5 block text-xs text-secondary">
                  {formatMeetingDate(m.startedAt, locale)} ·{' '}
                  {formatDuration(m.durationMinutes, locale)}
                </span>
              </span>
              <Icon name="chevron" className={cn(chevronNudge, 'h-4 w-4')} />
            </Link>
          </li>
        ))}
      </ol>
      <Link to="/meetings" className={cn(buttonClass(), 'group -ml-3 mt-3')}>
        {t.allMeetings(total)}
        <Icon name="arrow" className={chevronNudge} />
      </Link>
    </section>
  );
}
