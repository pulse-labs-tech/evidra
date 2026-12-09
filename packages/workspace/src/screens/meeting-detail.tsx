// Meeting detail. URL: /meetings/:id?tab=transcript&t=154&from=overview —
// `t` is the cited second (the playhead), `from` the tab a citation was
// opened from, so "Back to Overview" survives a reload or a shared link.

import {
  exportFileName,
  formatMeetingDate,
  isOnDeviceMeeting,
  meetingToMarkdown,
} from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import {
  Avatar,
  Badge,
  Button,
  buttonClass,
  cn,
  Heading,
  Icon,
  Input,
  MeetingCover,
  Panel,
  Tabs,
} from '@evidra/ui';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, stripSearchParams, Link, notFound } from '@tanstack/react-router';
import { useState } from 'react';
import { z } from 'zod';
import { AskPanel } from '../components/ask-panel';
import { prefetchMeeting, queries, useRenameMeeting } from '../data/queries';
import { ActivityTab } from '../meeting/activity-tab';
import { AudioPlayer, WAVEFORM_BARS } from '../meeting/audio-player';
import { MiniPlayer } from '../meeting/mini-player';
import { NotesTab } from '../meeting/notes-tab';
import { OverviewTab } from '../meeting/overview-tab';
import { sourceGlyph } from '../meeting/source-glyph';
import {
  DETAIL_TABS,
  type DetailTab,
  DetailTabSchema,
  SIDE_TABS,
  toDetailTab,
} from '../meeting/tabs';
import { TranscriptTab } from '../meeting/transcript-tab';
import { usePlayback } from '../meeting/use-playback';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { useWide } from '../shell/use-wide';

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
  const { data: m } = useSuspenseQuery(queries.meeting(services, meetingId));
  const { data: segments } = useSuspenseQuery(queries.segments(services, meetingId));
  // every meeting is recorded or uploaded and transcribed on this device
  const src = m && isOnDeviceMeeting(m) ? recordings?.url(meetingId) : undefined;
  const { data: peaks } = useQuery({
    ...queries.peaks(services, meetingId, WAVEFORM_BARS),
    enabled: src !== undefined,
  });
  const playback = usePlayback((m?.durationMinutes ?? 1) * 60, t ?? 0, src);
  const wide = useWide();
  // deleted after the loader ran (e.g. a local reset): same as a bad link
  if (!m) throw notFound();

  const setTab = (next: DetailTab) =>
    navigate({ search: (prev) => ({ ...prev, tab: next, from: undefined }) });
  // beside the transcript, "Transcript" is not one of the tabs: it opens on Overview
  const sideTab: DetailTab = tab === 'transcript' ? 'overview' : tab;
  const cite = (seconds: number) =>
    navigate({
      search: wide
        ? { tab, t: seconds, from: undefined }
        : { tab: 'transcript', t: seconds, from: tab === 'transcript' ? from : tab },
    });

  const tabContent = (current: DetailTab) => (
    <>
      {current === 'transcript' && (
        <TranscriptTab
          meetingId={meetingId}
          segments={segments}
          playback={playback}
          citedAt={t}
          returnTo={from}
          onReturn={() => from && setTab(from)}
        />
      )}
      {current === 'overview' && <OverviewTab meeting={m} segments={segments} onCite={cite} />}
      {current === 'actions' && (
        <>
          <Heading>{msg.actions.title}</Heading>
          <p className="mt-4 max-w-prose text-sm leading-6 text-secondary">{msg.actions.body}</p>
        </>
      )}
      {current === 'notes' && <NotesTab meetingId={meetingId} />}
      {current === 'ask' && (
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
      )}
      {current === 'activity' && <ActivityTab meetingId={meetingId} />}
    </>
  );

  const details = (
    <>
      <Panel className="p-5">
        <Heading level={3}>{msg.participants.title}</Heading>
        {!m.participants.length && (
          <p className="mt-4 text-sm text-secondary">{msg.participants.none}</p>
        )}
        <ul className="mt-4 space-y-3">
          {m.participants.map((n) => (
            <li key={n} className="flex items-center gap-3 text-sm">
              <Avatar name={common.speaker(n)} />
              {common.speaker(n)}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel className="p-5">
        <Heading level={3}>{msg.processing.title}</Heading>
        <p className="mt-4 flex gap-2 text-sm">
          <Icon name="check" className="text-success" />
          {msg.processing.done}
        </p>
        <p className="mt-2 text-sm leading-6 text-secondary">{msg.processing.pending}</p>
      </Panel>
    </>
  );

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
      <Link to="/meetings" className={cn(buttonClass(), 'group -ml-3 mb-3')}>
        <Icon
          name="chevron"
          className="h-4 w-4 rotate-180 transition-transform duration-150 group-hover:-translate-x-0.5"
        />
        {msg.back}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-5">
          <button
            type="button"
            aria-label={msg.changeCover}
            onClick={() => openDialog({ id: 'meeting-cover', meetingId })}
            className="group relative hidden h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-line outline-none transition-[border-color] duration-150 hover:border-line-strong focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none sm:block"
          >
            <MeetingCover
              seed={meetingId}
              cover={m.cover}
              className="transition-transform duration-500 ease-out-expo group-hover:scale-105 motion-reduce:transition-none"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors duration-150 group-hover:bg-subtle"
            >
              <Icon name="edit" className="h-3.5 w-3.5" />
            </span>
          </button>
          <div className="min-w-0 flex-1">
            {/* keyed: a rename form opened on one meeting never carries over to another */}
            <MeetingTitle key={meetingId} meetingId={meetingId} title={m.title} />
            <div className="mb-6 mt-3 flex flex-wrap items-center gap-3 text-sm text-secondary">
              <span>{formatMeetingDate(m.startedAt, locale)}</span>
              <span aria-hidden="true">·</span>
              <span>{msg.minutes(m.durationMinutes)}</span>
              {m.participants.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{common.participants(m.participants.length)}</span>
                </>
              )}
              <Badge icon={sourceGlyph(m.tag)}>{common.tag(m.tag)}</Badge>
              <Badge icon="shield">
                {services.platform.encryption?.state === 'encrypted'
                  ? msg.encryptedOnDevice
                  : msg.storedOnDevice}
              </Badge>
            </div>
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
      <MiniPlayer playback={playback} />
      {wide ? (
        // review layout: the transcript stays beside whichever other tab is open
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-2">
          <Panel className="p-5 sm:p-7">
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <Heading className="flex-1">{msg.tabs.transcript}</Heading>
              <Badge icon="file">{msg.originalSource}</Badge>
            </div>
            <TranscriptTab
              meetingId={meetingId}
              segments={segments}
              playback={playback}
              citedAt={t}
              returnTo={undefined}
              onReturn={() => {}}
              showHeader={false}
              // the passages scroll on their own; search and filters stay above them
              listClassName="max-h-[calc(100dvh-20rem)] overflow-y-auto overscroll-contain"
            />
          </Panel>
          <div className="space-y-4">
            <AudioPlayer
              className="static"
              playback={playback}
              peaks={src ? (peaks ?? undefined) : undefined}
              note={msg.playerNote}
            />
            <Panel className="overflow-hidden">
              <div className="border-b border-line px-4 pt-2">
                <Tabs
                  label={msg.tabsLabel}
                  values={SIDE_TABS}
                  labels={msg.tabs}
                  value={sideTab}
                  change={(next) => void setTab(toDetailTab(next))}
                />
              </div>
              <div className="p-5 sm:p-6">{tabContent(sideTab)}</div>
            </Panel>
            {details}
          </div>
        </div>
      ) : (
        <>
          <Tabs
            label={msg.tabsLabel}
            values={DETAIL_TABS}
            labels={msg.tabs}
            value={tab}
            change={(next) => void setTab(toDetailTab(next))}
          />
          <div className="mt-6 grid items-start gap-5">
            <Panel className="p-5 sm:p-6">{tabContent(tab)}</Panel>
            <aside className="space-y-4">{details}</aside>
          </div>
        </>
      )}
    </>
  );
}

/** The title, with a rename form in its place while editing. */
function MeetingTitle({ meetingId, title }: { meetingId: string; title: string }) {
  const msg = useMessages(meetingMessages);
  const common = useMessages(commonMessages);
  const rename = useRenameMeeting(meetingId);
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <div className="flex items-start gap-1">
        <Heading level={1} className="min-w-0 break-words">
          {title}
        </Heading>
        <Button
          icon="edit"
          aria-label={msg.rename}
          className="-my-1.5 shrink-0 text-secondary"
          onClick={() => setDraft(title)}
        />
      </div>
    );
  }
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.trim() || draft.trim() === title) return setDraft(null);
        rename.mutate(draft, { onSuccess: () => setDraft(null) });
      }}
    >
      <Input
        aria-label={msg.titleLabel}
        autoFocus
        required
        maxLength={200}
        className="min-w-0 flex-1 text-lg font-semibold"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            setDraft(null);
          }
        }}
      />
      <Button type="submit" variant="primary" disabled={rename.isPending}>
        {common.save}
      </Button>
      <Button type="button" onClick={() => setDraft(null)}>
        {common.cancel}
      </Button>
    </form>
  );
}
