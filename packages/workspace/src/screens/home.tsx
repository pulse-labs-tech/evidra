// Home: greeting beside the weekly meeting-activity spark, current capture or next
// meeting, what needs attention, recent meetings.

import {
  firstName,
  formatMeetingDate,
  greeting,
  needsAttention,
  RECORDED_TAG,
  todayLabel,
  UPLOADED_TAG,
  weeklyActivity,
  weekToDate,
} from '@evidra/core';
import {
  ActivitySpark,
  Avatar,
  Badge,
  Button,
  buttonClass,
  cardLink,
  chevronNudge,
  cn,
  Heading,
  Icon,
  LetterpressHeadline,
  listRow,
  Panel,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { CaptureClock, CaptureProgressValue } from '../capture/capture-clock';
import { useCaptureResult, useCaptureStatus } from '../capture/capture-context';
import { StartMeeting } from '../components/start-meeting';
import { UpcomingMeeting } from '../components/upcoming-meeting';
import { queries } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  loader: ({ context: { queryClient, services } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.meetings(services)),
      queryClient.ensureQueryData(queries.dailyActivity(services)),
    ]),
  component: HomeScreen,
});

/** meetings listed under "Recent meetings" */
const RECENT = 6;

const shortDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const monthOf = (monday: string) => {
  const thursday = new Date(`${monday}T12:00:00`);
  thursday.setDate(thursday.getDate() + 3);
  return thursday.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
};

function HomeScreen() {
  const services = useServices();
  const navigate = useNavigate();
  const { openDialog } = useUiActions();
  const capture = useCaptureStatus();
  const captureResult = useCaptureResult();
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const { data: profile } = useSuspenseQuery(queries.profile(services));
  const { data: activity } = useSuspenseQuery(queries.dailyActivity(services));
  const weeks = weeklyActivity(activity);
  const soFar = weekToDate(activity);
  // each week is named by the month its Thursday falls in; print it once per month
  const months = weeks.map((w) => monthOf(w.date));
  const points = weeks.map((w, i) => ({
    key: w.date,
    value: w.value,
    label: months[i] !== months[i - 1] ? months[i]! : '',
  }));
  const [dismissed, setDismissed] = useState(false);
  const open = needsAttention(actionItems);
  // the meeting the first item needing an owner or a date belongs to
  const firstOpen = actionItems.find((a) => !a.done && (!a.owner || !a.due));
  const openMeeting = meetings.find((m) => m.id === firstOpen?.meetingId);
  const jiraFailed = automation.jiraSync === 'failed';
  const { demo } = services.platform;
  const search = services.ask.mode === 'search';

  return (
    <>
      <Panel className="mb-7 grid gap-10 overflow-hidden p-6 sm:p-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] xl:items-center xl:gap-8">
        <div className="min-w-0">
          <p className="mb-5 font-mono text-[11px] tracking-widest text-secondary">
            YOUR WORKSPACE · {todayLabel().toUpperCase()}
          </p>
          <LetterpressHeadline
            lines={[`${greeting()},`, `${firstName(profile.name)}.`]}
            subhead="Your conversations, decisions, and next steps in one place."
          />
          {/* the actions arrive just after the headline locks (~850ms) */}
          <div className="mt-7 flex flex-wrap gap-3 motion-safe:animate-hero-rise motion-safe:[animation-delay:700ms]">
            <Link to="/ask" className={buttonClass('primary')}>
              <Icon name={search ? 'search' : 'spark'} />
              {search ? 'Search meetings' : 'Ask Evidra'}
            </Link>
            <Link to="/meetings" className={buttonClass('secondary')}>
              View meetings
            </Link>
          </div>
        </div>
        <div className="min-w-0 xl:border-l xl:border-line xl:pl-8">
          <ActivitySpark
            data={points}
            value={soFar.current}
            unit={`${soFar.current === 1 ? 'meeting' : 'meetings'} this week`}
            delta={{ value: soFar.current - soFar.previous, against: 'this time last week' }}
            label="Meetings per week"
            describe={(point) =>
              `${point.key === weeks.at(-1)?.date ? 'This week' : `Wk of ${shortDate(point.key)}`} · ${point.value}`
            }
            onSelect={() => void navigate({ to: '/meetings' })}
          />
        </div>
      </Panel>

      {capture.recording ? (
        <Panel className="mb-6 flex items-center justify-between p-6">
          <div>
            <Badge icon="mic">
              Recording · <CaptureClock className="tabular-nums" />
            </Badge>
            <Heading className="mt-3">{capture.title || 'Untitled meeting'}</Heading>
          </div>
          <Link to="/capture/live" className={buttonClass('primary')}>
            Return to recording
          </Link>
        </Panel>
      ) : !demo ? (
        // no calendar is connected: nothing is "up next"
        <StartMeeting />
      ) : !dismissed ? (
        <UpcomingMeeting onDismiss={() => setDismissed(true)} />
      ) : (
        <Panel className="p-6">
          <Heading>No upcoming meetings</Heading>
          <p className="mt-2 text-sm text-secondary">
            Start a recording or upload an existing conversation.
          </p>
          <Button
            variant="primary"
            className="mt-4"
            icon="plus"
            onClick={() => openDialog({ id: 'new-meeting' })}
          >
            New meeting
          </Button>
        </Panel>
      )}

      {capture.processing && (
        <Panel className="mt-5 flex flex-wrap items-center justify-between gap-3 p-5">
          <span className="text-sm">
            {capture.failed ? (
              'Processing stopped · Your meeting needs attention'
            ) : capture.ready ? (
              captureResult?.sample === false ? (
                'Transcript ready · Made on this device'
              ) : (
                'Transcript ready · Jira sync needs attention'
              )
            ) : (
              <>
                Processing your meeting · <CaptureProgressValue />%
              </>
            )}
          </span>
          <Link to="/capture/processing" className={cn(buttonClass(), 'group')}>
            View progress
            <Icon name="arrow" className={chevronNudge} />
          </Link>
        </Panel>
      )}

      <div className="mb-4 mt-8 flex items-center gap-2">
        <Heading>Needs attention</Heading>
        <Badge>{open + (jiraFailed ? 1 : 0)}</Badge>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {open > 0 && openMeeting && (
          <Link
            to="/meetings/$meetingId"
            params={{ meetingId: openMeeting.id }}
            search={{ tab: 'actions' }}
            className={cn(cardLink, 'group')}
          >
            <AttentionCard
              icon="users"
              title={`${open} action ${open === 1 ? 'item needs' : 'items need'} an owner or due date`}
              detail={openMeeting.title}
            />
          </Link>
        )}
        {jiraFailed && (
          <Link to="/automations" search={{ tab: 'history' }} className={cn(cardLink, 'group')}>
            <AttentionCard
              icon="workflow"
              title="Jira sync needs reconnecting"
              detail="Your transcript and meeting data are safe."
            />
          </Link>
        )}
        {open === 0 && !jiraFailed && (
          <p className="text-sm text-secondary">You’re all caught up. No items need attention.</p>
        )}
      </div>

      <div className="mb-4 mt-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Heading>Recent meetings</Heading>
          <span className="text-sm text-secondary">{meetings.length}</span>
        </div>
        <Link to="/meetings" className={cn(buttonClass(), 'group -mr-3')}>
          All meetings
          <Icon name="arrow" className={chevronNudge} />
        </Link>
      </div>
      {!meetings.length ? (
        <Panel className="p-10 text-center">
          <Icon name="file" className="mx-auto mb-4 text-secondary" />
          <Heading>No meetings yet</Heading>
          <p className="mt-2 text-sm text-secondary">
            Record or upload your first meeting; its transcript appears here.
          </p>
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <div className="hidden grid-cols-[1fr_112px_136px_64px] gap-4 border-b border-line bg-canvas px-5 py-3 text-xs font-medium text-secondary lg:grid">
            <span>MEETING</span>
            <span>PARTICIPANTS</span>
            <span>WHEN</span>
            <span>DURATION</span>
          </div>
          {meetings.slice(0, RECENT).map((m, i) => (
            <Link
              key={m.id}
              to="/meetings/$meetingId"
              params={{ meetingId: m.id }}
              className={cn(
                listRow,
                'group grid min-h-24 grid-cols-[1fr_auto] items-center gap-4 border-b border-line px-5 py-4 text-sm last:border-0 lg:grid-cols-[1fr_112px_136px_64px]',
              )}
            >
              <span className="flex min-w-0 items-center gap-4">
                <span className="hidden rounded-lg border border-line p-2.5 text-secondary sm:block">
                  <Icon
                    name={
                      m.tag === UPLOADED_TAG
                        ? 'upload'
                        : m.tag === RECORDED_TAG
                          ? 'mic'
                          : i === 3
                            ? 'users'
                            : 'file'
                    }
                  />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink decoration-line-strong underline-offset-4 group-hover:underline">
                    {m.title}
                  </span>
                  <span className="mt-1.5 flex items-center gap-2 whitespace-nowrap text-xs text-secondary">
                    <Icon name="check" className="h-3.5 w-3.5 text-success" />
                    Transcript ready<span className="text-line-strong">·</span>
                    {m.tag}
                  </span>
                </span>
              </span>
              <span className="hidden -space-x-2 lg:flex">
                {m.participants.map((n, j) => (
                  <Avatar key={n} name={n} index={j} />
                ))}
                {!m.participants.length && (
                  <span className="text-sm text-secondary" title="Speakers are not identified yet">
                    —
                  </span>
                )}
              </span>
              <span className="hidden text-sm font-normal text-secondary lg:block">
                {formatMeetingDate(m.startedAt)}
              </span>
              <span className="font-mono text-xs font-normal text-secondary">
                {m.durationMinutes} min
              </span>
            </Link>
          ))}
        </Panel>
      )}

      {!capture.recording && (
        <Button
          variant="primary"
          icon="mic"
          onClick={() => openDialog({ id: 'new-meeting', method: 'record' })}
          className="fixed bottom-24 right-4 z-30 min-h-14 rounded-2xl px-5 shadow-lg shadow-action/25 md:hidden"
        >
          Record
        </Button>
      )}

      {/* with real data the start panel above offers the upload */}
      {demo && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-line-strong px-5 py-3">
          <span className="flex items-center gap-2 text-sm text-secondary">
            <Icon name="upload" className="h-4 w-4" />
            Have a recording already? Bring the conversation here.
          </span>
          <Button
            className="group"
            onClick={() => openDialog({ id: 'new-meeting', method: 'upload' })}
          >
            Upload a file <Icon name="arrow" className={cn('h-4 w-4', chevronNudge)} />
          </Button>
        </div>
      )}
    </>
  );
}

function AttentionCard(props: { icon: 'users' | 'workflow'; title: string; detail: string }) {
  return (
    <span className="flex min-h-28 items-center gap-4 p-5">
      <span className="rounded-lg bg-warning-subtle p-3 text-warning">
        <Icon name={props.icon} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{props.title}</span>
        <span className="mt-1.5 block text-sm text-secondary">{props.detail}</span>
      </span>
      <Icon name="chevron" className={chevronNudge} />
    </span>
  );
}
