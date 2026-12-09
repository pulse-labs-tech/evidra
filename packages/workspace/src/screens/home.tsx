// Home: where you are (today, this week in one line), what is running now (a
// recording, a transcription), what needs you, then the year at a glance (an
// overview chart, the speech engine) and the meetings as a table. Only what is
// in flight moves (the on-air dot while recording); every number is real.

import { formatDate, formatDuration, needsAttention, thisWeek } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Button, buttonClass, cardLink, chevronNudge, cn, Icon } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { CaptureClock, CaptureProgressValue } from '../capture/capture-clock';
import { useCaptureResult, useCaptureStatus } from '../capture/capture-context';
import { EmptyMeetings } from '../components/empty-meetings';
import { SpeechModelReminder, StartActions } from '../components/start-meeting';
import { queries } from '../data/queries';
import { MeetingsTable } from '../home/meetings-table';
import { OverviewCard } from '../home/overview-card';
import { PerformanceCard, SpeechEngineCard } from '../home/health-cards';
import { commonMessages } from '../messages/common';
import { homeMessages } from '../messages/home';
import { shellMessages } from '../messages/shell';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  // both load with the page, so the chart and the table are there on the first paint
  loader: ({ context: { queryClient, services } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.meetings(services)),
      queryClient.ensureQueryData(queries.actionItems(services)),
    ]),
  component: HomeScreen,
});

function HomeScreen() {
  const t = useMessages(homeMessages);
  const locale = useLocale();
  const services = useServices();
  const capture = useCaptureStatus();
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
  const recorder = services.platform.recorder;
  const { openDialog } = useUiActions();
  // read once per visit: Home is a glance, not a clock
  const [now] = useState(() => new Date());
  const week = thisWeek(meetings, now);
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

      {meetings.length ? (
        <>
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <OverviewCard
              meetings={meetings}
              actionItems={actionItems}
              now={now}
              className="lg:row-span-2"
            />
            <PerformanceCard />
            <SpeechEngineCard />
          </div>
          <MeetingsTable meetings={meetings} actionItems={actionItems} className="mt-6" />
        </>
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
          onClick={() => openDialog({ id: 'new-meeting', mode: 'record' })}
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
  const made = useCaptureResult()?.meetingId;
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
      {/* a transcript that is ready opens; a transcription running or stopped shows where it is */}
      {made ? (
        <Link
          to="/meetings/$meetingId"
          params={{ meetingId: made }}
          className={cn(buttonClass('secondary'), 'group')}
        >
          {t.inFlight.viewResult}
          <Icon name="arrow" className={chevronNudge} />
        </Link>
      ) : (
        <Button
          variant="secondary"
          className="group"
          onClick={() => openDialog({ id: 'processing' })}
        >
          {capture.failed ? t.inFlight.seeWhy : t.inFlight.viewProgress}
          <Icon name="arrow" className={chevronNudge} />
        </Button>
      )}
    </div>
  );
}
