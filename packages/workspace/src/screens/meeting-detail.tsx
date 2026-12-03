// Meeting detail. URL: /meetings/:id?tab=transcript&t=154&from=overview —
// `t` is the cited second (the playhead), `from` the tab a citation was
// opened from, so "Back to Overview" survives a reload or a shared link.

import {
  exportFileName,
  formatMeetingDate,
  isRecordedMeeting,
  meetingToMarkdown,
} from '@evidra/core';
import { Avatar, Badge, Button, buttonClass, cn, Heading, Icon, Panel, Tabs } from '@evidra/ui';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, stripSearchParams, Link, notFound } from '@tanstack/react-router';
import { z } from 'zod';
import { AskPanel } from '../components/ask-panel';
import { prefetchMeeting, queries } from '../data/queries';
import { ActionItems } from '../meeting/action-items';
import { ActivityTab } from '../meeting/activity-tab';
import { AudioPlayer } from '../meeting/audio-player';
import { NotesTab } from '../meeting/notes-tab';
import { OverviewTab } from '../meeting/overview-tab';
import { DETAIL_TABS, type DetailTab, DetailTabSchema, tabFromLabel } from '../meeting/tabs';
import { TranscriptTab } from '../meeting/transcript-tab';
import { usePlayback } from '../meeting/use-playback';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export const meetingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/meetings/$meetingId',
  validateSearch: z.object({
    tab: DetailTabSchema.default('transcript').catch('transcript'),
    t: z.coerce.number().int().nonnegative().optional().catch(undefined),
    from: DetailTabSchema.optional().catch(undefined),
  }),
  search: { middlewares: [stripSearchParams({ tab: 'transcript' })] },
  loader: async ({ context: { queryClient, services }, params }) => {
    const [meeting] = await prefetchMeeting(queryClient, services, params.meetingId);
    if (!meeting) throw notFound();
    return { title: meeting.title };
  },
  component: MeetingDetailScreen,
});

function MeetingDetailScreen() {
  const services = useServices();
  const queryClient = useQueryClient();
  const { meetingId } = meetingRoute.useParams();
  const { tab, t, from } = meetingRoute.useSearch();
  const navigate = meetingRoute.useNavigate();
  const { openDialog, notify } = useUiActions();
  const { data: m } = useSuspenseQuery(queries.meeting(services, meetingId));
  const { data: segments } = useSuspenseQuery(queries.segments(services, meetingId));
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const playback = usePlayback((m?.durationMinutes ?? 1) * 60, t ?? 0);
  // deleted after the loader ran (e.g. a local reset): same as a bad link
  if (!m) throw notFound();
  // recorded and transcribed on this device: no sample summary, speakers or sync
  const recorded = isRecordedMeeting(m);

  const setTab = (next: DetailTab) =>
    navigate({ search: (prev) => ({ ...prev, tab: next, from: undefined }) });
  const cite = (seconds: number) =>
    navigate({
      search: { tab: 'transcript', t: seconds, from: tab === 'transcript' ? from : tab },
    });

  const exportMeeting = async () => {
    const summary = await queryClient.ensureQueryData(queries.summary(services, meetingId));
    const result = await services.platform.saveFile(
      exportFileName(m),
      meetingToMarkdown(m, summary, segments),
      'text/markdown',
    );
    if (result === 'saved') notify('Meeting exported as Markdown');
  };

  return (
    <>
      <Link to="/meetings" className={cn(buttonClass(), 'group -ml-3 mb-3')}>
        <Icon
          name="chevron"
          className="h-4 w-4 rotate-180 transition-transform duration-150 group-hover:-translate-x-0.5"
        />
        Meetings
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Heading level={1}>{m.title}</Heading>
          <div className="mb-6 mt-3 flex flex-wrap items-center gap-3 text-sm text-secondary">
            <span>{formatMeetingDate(m.startedAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{m.durationMinutes} min</span>
            <span aria-hidden="true">·</span>
            <span>{m.participants.length} participants</span>
            <Badge icon="shield">Stored on this device</Badge>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            icon="users"
            onClick={() => openDialog({ id: 'share-meeting', meetingId })}
          >
            Share
          </Button>
          <Button variant="secondary" icon="upload" onClick={() => void exportMeeting()}>
            Export
          </Button>
        </div>
      </div>
      <Tabs
        values={Object.values(DETAIL_TABS)}
        value={DETAIL_TABS[tab]}
        change={(label) => void setTab(tabFromLabel(label))}
      />
      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(560px,1fr)_300px]">
        <Panel className="p-5 sm:p-6">
          {tab === 'transcript' && (
            <TranscriptTab
              meetingId={meetingId}
              segments={segments}
              playback={playback}
              citedAt={t}
              returnTo={from}
              onReturn={() => from && setTab(from)}
            />
          )}
          {tab === 'overview' && (
            <OverviewTab meetingId={meetingId} segments={segments} onCite={cite} />
          )}
          {tab === 'actions' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Heading>Action items</Heading>
                <Badge tone="ai" icon="spark">
                  Extracted by AI
                </Badge>
              </div>
              <ActionItems meetingId={meetingId} segments={segments} onCite={cite} />
              <p className="mt-5 text-xs text-secondary">
                Changes save on this device. No external task system is connected.
              </p>
            </>
          )}
          {tab === 'notes' && <NotesTab meetingId={meetingId} />}
          {tab === 'ask' && <AskPanel segments={segments} onCite={cite} />}
          {tab === 'activity' && <ActivityTab meetingId={meetingId} />}
        </Panel>
        <aside className="space-y-4">
          <AudioPlayer
            playback={playback}
            note={
              recorded
                ? 'The recording is kept on this device; playback is not connected yet.'
                : 'Audio playback arrives with capture.'
            }
          />
          <Panel className="p-5">
            <Heading level={3}>Participants</Heading>
            {!m.participants.length && (
              <p className="mt-4 text-sm text-secondary">Speakers are not identified yet.</p>
            )}
            <ul className="mt-4 space-y-3">
              {m.participants.map((n, i) => (
                <li key={n} className="flex items-center gap-3 text-sm">
                  <Avatar name={n} index={i} />
                  {n}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel className="p-5">
            <Heading level={3}>Processing status</Heading>
            {recorded ? (
              <>
                <p className="mt-4 flex gap-2 text-sm">
                  <Icon name="check" className="text-success" />
                  Transcribed on this device
                </p>
                <p className="mt-2 text-sm leading-6 text-secondary">
                  Summary, action items and syncing are not connected yet.
                </p>
              </>
            ) : (
              <p className="mt-4 flex gap-2 text-sm">
                <Icon name="check" className="text-success" />
                Transcript & summary ready
              </p>
            )}
            {recorded ? null : automation.jiraSync === 'failed' ? (
              <>
                <p className="mt-4 flex items-center gap-2 text-sm text-warning">
                  <Icon name="warning" />
                  Jira sync failed
                </p>
                <p className="mt-2 text-sm leading-6 text-secondary">
                  Meeting data is safe. Reconnect Jira to retry only this step.
                </p>
                <Link
                  to="/automations"
                  search={{ tab: 'history' }}
                  className={cn(buttonClass('secondary'), 'mt-3')}
                >
                  Review failed step
                </Link>
              </>
            ) : (
              <p className="mt-4 text-sm text-success">Jira sync completed</p>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
