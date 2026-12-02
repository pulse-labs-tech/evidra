// Home: greeting beside the meeting-activity heatmap, current capture or next
// meeting, what needs attention, recent meetings.

import {
  firstName,
  formatMeetingDate,
  formatTime,
  greeting,
  needsAttention,
  todayLabel,
} from '@evidra/core';
import {
  ActivityHeatmap,
  Avatar,
  Badge,
  Button,
  buttonClass,
  cn,
  Heading,
  Icon,
  LetterpressHeadline,
  Panel,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useCapture } from '../capture/capture-context';
import { UpcomingMeeting } from '../components/upcoming-meeting';
import { queries } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiState } from '../shell/ui-state';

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

const shortDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function HomeScreen() {
  const services = useServices();
  const navigate = useNavigate();
  const { openDialog } = useUiState();
  const capture = useCapture();
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const { data: profile } = useSuspenseQuery(queries.profile(services));
  const { data: activity } = useSuspenseQuery(queries.dailyActivity(services));
  const thisWeek = activity.slice(-7).reduce((sum, d) => sum + d.value, 0);
  const [dismissed, setDismissed] = useState(false);
  const open = needsAttention(actionItems);
  const jiraFailed = automation.jiraSync === 'failed';

  return (
    <>
      <Panel className="mb-7 grid gap-10 overflow-hidden p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)] lg:items-center lg:gap-8">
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
              <Icon name="spark" />
              Ask Evidra
            </Link>
            <Link to="/meetings" className={buttonClass('secondary')}>
              View meetings
            </Link>
          </div>
        </div>
        <div className="min-w-0 lg:border-l lg:border-line lg:pl-8">
          <p className="mb-4 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-medium tracking-tight">{thisWeek}</span>
            <span className="text-sm text-secondary">
              {thisWeek === 1 ? 'meeting' : 'meetings'} this week
            </span>
          </p>
          <ActivityHeatmap
            data={activity}
            label="Meeting activity"
            describe={(day) =>
              `${shortDate(day.date)} · ${day.value} ${day.value === 1 ? 'meeting' : 'meetings'}`
            }
            onSelect={() => void navigate({ to: '/meetings' })}
          />
        </div>
      </Panel>

      {capture.recording ? (
        <Panel className="mb-6 flex items-center justify-between p-6">
          <div>
            <Badge icon="mic">Recording · {formatTime(capture.elapsed)}</Badge>
            <Heading className="mt-3">{capture.title || 'Untitled meeting'}</Heading>
          </div>
          <Link to="/capture/live" className={buttonClass('primary')}>
            Return to recording
          </Link>
        </Panel>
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
            {capture.ready
              ? 'Transcript ready · Jira sync needs attention'
              : `Processing your meeting · ${capture.progress}%`}
          </span>
          <Link to="/capture/processing" className={buttonClass()}>
            <Icon name="arrow" />
            View progress
          </Link>
        </Panel>
      )}

      <div className="mb-4 mt-8 flex items-center gap-2">
        <Heading>Needs attention</Heading>
        <Badge>{open + (jiraFailed ? 1 : 0)}</Badge>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {open > 0 && (
          <AttentionCard
            icon="users"
            title={`${open} action ${open === 1 ? 'item needs' : 'items need'} an owner or due date`}
            detail="Product strategy & roadmap"
            onClick={() =>
              navigate({
                to: '/meetings/$meetingId',
                params: { meetingId: 'product' },
                search: { tab: 'actions' },
              })
            }
          />
        )}
        {jiraFailed && (
          <AttentionCard
            icon="workflow"
            title="Jira sync needs reconnecting"
            detail="Your transcript and meeting data are safe."
            onClick={() => navigate({ to: '/automations', search: { tab: 'history' } })}
          />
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
        <Link to="/meetings" className={buttonClass()}>
          <Icon name="arrow" />
          All meetings
        </Link>
      </div>
      <Panel>
        <div className="hidden grid-cols-[1fr_112px_136px_64px] gap-4 border-b border-line bg-canvas px-5 py-3 text-xs font-medium text-secondary lg:grid">
          <span>MEETING</span>
          <span>PARTICIPANTS</span>
          <span>WHEN</span>
          <span>DURATION</span>
        </div>
        {meetings.map((m, i) => (
          <Link
            key={m.id}
            to="/meetings/$meetingId"
            params={{ meetingId: m.id }}
            className={cn(
              buttonClass(),
              'grid min-h-24 w-full grid-cols-[1fr_auto] gap-4 rounded-none border-b border-line px-5 py-4 text-left last:border-0 lg:grid-cols-[1fr_112px_136px_64px]',
            )}
          >
            <span className="flex min-w-0 items-center gap-4">
              <span className="hidden rounded-lg border border-line p-2.5 text-secondary sm:block">
                <Icon name={i === 3 ? 'users' : 'file'} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink">{m.title}</span>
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

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-line-strong px-5 py-3">
        <span className="flex items-center gap-2 text-sm text-secondary">
          <Icon name="upload" className="h-4 w-4" />
          Have a recording already? Bring the conversation here.
        </span>
        <Button onClick={() => openDialog({ id: 'new-meeting', method: 'upload' })}>
          Upload a file <Icon name="arrow" className="h-4 w-4" />
        </Button>
      </div>
    </>
  );
}

function AttentionCard(props: {
  icon: 'users' | 'workflow';
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <Panel>
      <Button onClick={props.onClick} className="min-h-28 w-full justify-start gap-4 p-5 text-left">
        <span className="rounded-lg bg-warning-subtle p-3 text-warning">
          <Icon name={props.icon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{props.title}</span>
          <span className="mt-1.5 block text-sm text-secondary">{props.detail}</span>
        </span>
        <Icon name="chevron" />
      </Button>
    </Panel>
  );
}
