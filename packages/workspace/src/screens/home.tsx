// Home: greeting beside the weekly meeting-activity spark, current capture or next
// meeting, what needs attention, recent meetings.

import {
  firstName,
  greeting,
  needsAttention,
  todayLabel,
  weeklyActivity,
  weekToDate,
} from '@evidra/core';
import {
  ActivitySpark,
  Badge,
  Button,
  buttonClass,
  cardLink,
  chevronNudge,
  cn,
  Heading,
  Icon,
  LetterpressHeadline,
  Panel,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link, useNavigate } from '@tanstack/react-router';
import { CaptureClock, CaptureProgressValue } from '../capture/capture-clock';
import { useCaptureStatus } from '../capture/capture-context';
import { EmptyMeetings } from '../components/empty-meetings';
import { StartMeeting } from '../components/start-meeting';
import { queries } from '../data/queries';
import { MeetingCard } from '../meeting/meeting-card';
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
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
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
  const open = needsAttention(actionItems);
  // the Record button waits while a meeting is still being transcribed
  const busyProcessing = capture.processing && !capture.ready && !capture.failed;
  // the meeting the first item needing an owner or a date belongs to
  const firstOpen = actionItems.find((a) => !a.done && (!a.owner || !a.due));
  const openMeeting = meetings.find((m) => m.id === firstOpen?.meetingId);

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
              <Icon name="search" />
              Search meetings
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
      ) : (
        <StartMeeting />
      )}

      {capture.processing && (
        <Panel className="mt-5 flex flex-wrap items-center justify-between gap-3 p-5">
          <span className="text-sm">
            {capture.failed ? (
              'Processing stopped · Your meeting needs attention'
            ) : capture.ready ? (
              'Transcript ready · Made on this device'
            ) : (
              <>
                Processing your meeting · <CaptureProgressValue />%
              </>
            )}
          </span>
          <Button className="group" onClick={() => openDialog({ id: 'processing' })}>
            {capture.ready ? 'View result' : 'View progress'}
            <Icon name="arrow" className={chevronNudge} />
          </Button>
        </Panel>
      )}

      <div className="mb-4 mt-8 flex items-center gap-2">
        <Heading>Needs attention</Heading>
        <Badge>{open}</Badge>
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
        {open === 0 && (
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
        <EmptyMeetings title="No meetings yet">
          <p className="mt-2 text-sm text-secondary">
            Record or upload your first meeting; its transcript appears here.
          </p>
        </EmptyMeetings>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
          {meetings.slice(0, RECENT).map((m) => (
            <MeetingCard key={m.id} meeting={m} />
          ))}
        </div>
      )}

      {!capture.recording && !busyProcessing && services.platform.recorder && (
        <Button
          variant="primary"
          icon="mic"
          onClick={() => openDialog({ id: 'new-meeting', method: 'record' })}
          className="fixed bottom-24 right-4 z-30 min-h-14 rounded-lg px-5 shadow-menu md:hidden"
        >
          Record
        </Button>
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
