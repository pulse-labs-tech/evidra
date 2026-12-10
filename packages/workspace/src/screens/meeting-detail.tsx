// Meeting detail, in the session layout it was recorded in: the transcript on
// the left, one panel beside it, the rail of panels on the right. URL:
// /meetings/:id?tab=info&t=154&from=overview: `tab` is the open panel
// (Overview unless chosen; `transcript` is every panel closed), `t` the cited
// second (the playhead), `from` the panel a citation was opened from where the
// panel lay over the transcript, so "Back to Overview" survives a reload or a
// shared link.

import {
  exportFileName,
  formatMeetingDate,
  formatTime,
  isOnDeviceMeeting,
  meetingToMarkdown,
} from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Badge, Button, buttonClass, cn, Heading, Icon } from '@evidra/ui';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, stripSearchParams, Link, notFound } from '@tanstack/react-router';
import { z } from 'zod';
import { AskPanel } from '../components/ask-panel';
import { prefetchMeeting, queries, useLogActivity } from '../data/queries';
import { ActivityTab } from '../meeting/activity-tab';
import { AiPanel } from '../meeting/ai-panel';
import { WAVEFORM_BARS } from '../meeting/audio-player';
import { InfoPanel } from '../meeting/info-panel';
import { MiniPlayer } from '../meeting/mini-player';
import { NotedPanel } from '../meeting/noted-panel';
import { OverviewTab } from '../meeting/overview-tab';
import { meetingBox, SessionLayout, type SidePanel } from '../meeting/session-layout';
import { sourceGlyph } from '../meeting/source-glyph';
import { type DetailPanel, DetailTabSchema } from '../meeting/tabs';
import { TranscriptTab } from '../meeting/transcript-tab';
import { usePlayback } from '../meeting/use-playback';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { NotFound } from '../shell/route-fallbacks';
import { useUiActions } from '../shell/ui-state';
import { useWide } from '../shell/use-wide';

export const meetingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/meetings/$meetingId',
  validateSearch: z.object({
    tab: DetailTabSchema.default('overview').catch('overview'),
    t: z.coerce.number().int().nonnegative().optional().catch(undefined),
    from: DetailTabSchema.optional().catch(undefined),
  }),
  search: { middlewares: [stripSearchParams({ tab: 'overview' })] },
  // its own boundary: a meeting gone while its page is shown (the component throws) must not
  // take the shell down with it, which the root's boundary would
  notFoundComponent: NotFound,
  loader: async ({ context: { queryClient, services }, params }) => {
    const [meeting] = await prefetchMeeting(queryClient, services, params.meetingId);
    if (!meeting) throw notFound();
    return { title: meeting.title };
  },
  component: MeetingDetailScreen,
});

function MeetingDetailScreen() {
  const msg = useMessages(meetingMessages);
  const common = useMessages(commonMessages);
  const locale = useLocale();
  const services = useServices();
  const { recordings } = services.platform;
  const queryClient = useQueryClient();
  const { meetingId } = meetingRoute.useParams();
  const { tab, t, from } = meetingRoute.useSearch();
  const navigate = meetingRoute.useNavigate();
  const { openDialog, notify } = useUiActions();
  const { mutate: logActivity } = useLogActivity();
  const { data: m } = useSuspenseQuery(queries.meeting(services, meetingId));
  const { data: segments } = useSuspenseQuery(queries.segments(services, meetingId));
  // every meeting is recorded or uploaded and transcribed on this device
  const src = m && isOnDeviceMeeting(m) ? recordings?.url(meetingId) : undefined;
  const { data: peaks } = useQuery({
    ...queries.peaks(services, meetingId, WAVEFORM_BARS),
    enabled: src !== undefined,
  });
  const playback = usePlayback((m?.durationMinutes ?? 1) * 60, t ?? 0, src);
  // from `xl` the panel sits beside the transcript; narrower, it lies over it
  const wide = useWide();
  // deleted after the loader ran (e.g. a local reset): same as a bad link
  if (!m) throw notFound();

  const open: DetailPanel | null = tab === 'transcript' ? null : tab;
  const toggle = (id: DetailPanel) =>
    navigate({
      search: (prev) => ({ ...prev, tab: id === tab ? 'transcript' : id, from: undefined }),
    });
  // a cited moment: the transcript goes there; where the panel covers it, the panel steps aside
  const cite = (seconds: number) =>
    navigate({
      search:
        wide || !open
          ? { tab, t: seconds, from: undefined }
          : { tab: 'transcript', t: seconds, from: tab },
    });

  const panels: SidePanel<DetailPanel>[] = [
    { id: 'ai', label: msg.tabs.ai, icon: 'summary', content: <AiPanel /> },
    {
      id: 'notes',
      label: msg.tabs.notes,
      icon: 'edit',
      content: (
        <NotedPanel
          notesKey={meetingId}
          now={() => playback.get().position}
          timeHint={msg.notes.playheadTime}
          onCite={cite}
          onAdded={(seconds) =>
            logActivity({ meetingId, message: msg.notes.logged(formatTime(seconds)) })
          }
        />
      ),
    },
    {
      id: 'overview',
      label: msg.tabs.overview,
      icon: 'grid',
      content: <OverviewTab meeting={m} segments={segments} onCite={cite} />,
    },
    {
      id: 'actions',
      label: msg.tabs.actions,
      icon: 'task',
      content: (
        <>
          <Heading level={3}>{msg.actions.title}</Heading>
          <p className="mt-3 text-sm leading-6 text-secondary">{msg.actions.body}</p>
        </>
      ),
    },
    {
      id: 'activity',
      label: msg.tabs.activity,
      icon: 'clock',
      content: <ActivityTab meetingId={meetingId} />,
    },
    {
      id: 'info',
      label: msg.tabs.info,
      icon: 'info',
      content: (
        <InfoPanel meeting={m} playback={playback} peaks={src ? (peaks ?? undefined) : undefined} />
      ),
    },
    {
      id: 'ask',
      label: msg.tabs.ask,
      icon: 'ask',
      content: (
        <AskPanel
          meetingId={meetingId}
          onCite={(claim) =>
            claim.meetingId === meetingId
              ? cite(claim.sourceSeconds)
              : navigate({
                  to: '/meetings/$meetingId',
                  params: { meetingId: claim.meetingId },
                  search: { tab: 'transcript', t: claim.sourceSeconds },
                })
          }
        />
      ),
    },
  ];

  const exportMeeting = async () => {
    const summary = await queryClient.ensureQueryData(queries.summary(services, meetingId));
    const result = await services.platform.saveFile(
      exportFileName(m),
      meetingToMarkdown(m, summary, segments, locale),
      'text/markdown',
    );
    if (result === 'saved') notify(msg.exported);
  };

  return (
    <>
      <Link to="/meetings" className={cn(buttonClass(), 'group -ml-3 mb-2')}>
        <Icon
          name="chevron"
          className="h-4 w-4 rotate-180 transition-transform duration-150 group-hover:-translate-x-0.5"
        />
        {msg.back}
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <Heading level={1} className="break-words">
            {m.title}
          </Heading>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-secondary">
            <span>{formatMeetingDate(m.startedAt, locale)}</span>
            <span aria-hidden="true">·</span>
            <span>{msg.minutes(m.durationMinutes)}</span>
            <Badge icon={sourceGlyph(m.tag)}>{common.tag(m.tag)}</Badge>
            <Badge icon="shield">
              {services.platform.encryption?.state === 'encrypted'
                ? msg.encryptedOnDevice
                : msg.storedOnDevice}
            </Badge>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon="upload" onClick={() => void exportMeeting()}>
            {msg.export}
          </Button>
          <Button
            variant="secondary"
            icon="trash"
            aria-label={msg.deleteMeeting}
            onClick={() => openDialog({ id: 'delete-meeting', meetingId, title: m.title })}
          />
        </div>
      </div>
      <SessionLayout
        label={msg.railLabel}
        panels={panels}
        open={open}
        onToggle={(id) => void toggle(id)}
        className={meetingBox}
      >
        {/* the player is in Info; while Info is closed a compact one stays over the transcript */}
        {open !== 'info' && <MiniPlayer playback={playback} />}
        <div className="flex min-h-0 flex-1 flex-col px-5 pt-4 sm:px-6">
          <TranscriptTab
            meetingId={meetingId}
            segments={segments}
            playback={playback}
            citedAt={t}
            returnTo={from}
            onReturn={() =>
              from && navigate({ search: (prev) => ({ ...prev, tab: from, from: undefined }) })
            }
            // the passages scroll on their own; the title, search and copy stay above them
            listClassName="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          />
        </div>
      </SessionLayout>
    </>
  );
}
