// Meeting detail. URL: /meetings/:id?tab=transcript&t=154&from=overview —
// `t` is the cited second (the playhead), `from` the tab a citation was
// opened from, so "Back to Overview" survives a reload or a shared link.

import {
  exportFileName,
  formatMeetingDate,
  isOnDeviceMeeting,
  meetingToMarkdown,
} from '@evidra/core';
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
import { DETAIL_TABS, type DetailTab, DetailTabSchema, tabFromLabel } from '../meeting/tabs';
import { TranscriptTab } from '../meeting/transcript-tab';
import { usePlayback } from '../meeting/use-playback';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { useWide } from '../shell/use-wide';

/** the tabs beside the transcript, where "Transcript" is its own column */
const SIDE_TABS = (Object.keys(DETAIL_TABS) as DetailTab[]).filter((k) => k !== 'transcript');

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
          <Heading>Action items</Heading>
          <p className="mt-4 max-w-prose text-sm leading-6 text-secondary">
            Action items are extracted by AI, which is not connected yet. Use Notes to keep your
            own, and “Save to notes” in the transcript to quote a passage with its time.
          </p>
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
        <Heading level={3}>Participants</Heading>
        {!m.participants.length && (
          <p className="mt-4 text-sm text-secondary">Speakers are not identified yet.</p>
        )}
        <ul className="mt-4 space-y-3">
          {m.participants.map((n) => (
            <li key={n} className="flex items-center gap-3 text-sm">
              <Avatar name={n} />
              {n}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel className="p-5">
        <Heading level={3}>Processing status</Heading>
        <p className="mt-4 flex gap-2 text-sm">
          <Icon name="check" className="text-success" />
          Transcribed on this device
        </p>
        <p className="mt-2 text-sm leading-6 text-secondary">
          Speakers, summary and action items are not connected yet.
        </p>
      </Panel>
    </>
  );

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
        <div className="flex min-w-0 flex-1 items-start gap-5">
          <span className="hidden h-24 w-32 shrink-0 overflow-hidden rounded-xl border border-line sm:block">
            <MeetingCover seed={meetingId} />
          </span>
          <div className="min-w-0 flex-1">
            {/* keyed: a rename form opened on one meeting never carries over to another */}
            <MeetingTitle key={meetingId} meetingId={meetingId} title={m.title} />
            <div className="mb-6 mt-3 flex flex-wrap items-center gap-3 text-sm text-secondary">
              <span>{formatMeetingDate(m.startedAt)}</span>
              <span aria-hidden="true">·</span>
              <span>{m.durationMinutes} min</span>
              {m.participants.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{m.participants.length} participants</span>
                </>
              )}
              <Badge icon={sourceGlyph(m.tag)}>{m.tag}</Badge>
              <Badge icon="shield">Stored on this device</Badge>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon="upload" onClick={() => void exportMeeting()}>
            Export
          </Button>
          <Button
            variant="secondary"
            icon="trash"
            aria-label="Delete meeting"
            onClick={() => openDialog({ id: 'delete-meeting', meetingId, title: m.title })}
          />
        </div>
      </div>
      <MiniPlayer playback={playback} />
      {wide ? (
        // review layout: the transcript stays beside whichever other tab is open
        <div className="mt-6 grid items-start gap-5 xl:grid-cols-2">
          <Panel className="p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center gap-3">
              <Heading className="flex-1">Transcript</Heading>
              <Badge icon="file">Original source</Badge>
            </div>
            <div className="max-h-[calc(100dvh-16rem)] overflow-y-auto pr-1">
              <TranscriptTab
                meetingId={meetingId}
                segments={segments}
                playback={playback}
                citedAt={t}
                returnTo={undefined}
                onReturn={() => {}}
                showHeader={false}
              />
            </div>
          </Panel>
          <div className="space-y-4">
            <AudioPlayer
              className="static"
              playback={playback}
              peaks={src ? (peaks ?? undefined) : undefined}
              note="Played from the recording on this device."
            />
            <Panel className="overflow-hidden">
              <div className="border-b border-line px-4 pt-2">
                <Tabs
                  values={SIDE_TABS.map((k) => DETAIL_TABS[k])}
                  value={DETAIL_TABS[sideTab]}
                  change={(label) => void setTab(tabFromLabel(label))}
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
            values={Object.values(DETAIL_TABS)}
            value={DETAIL_TABS[tab]}
            change={(label) => void setTab(tabFromLabel(label))}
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
          aria-label="Rename meeting"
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
        aria-label="Meeting title"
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
        Save
      </Button>
      <Button type="button" onClick={() => setDraft(null)}>
        Cancel
      </Button>
    </form>
  );
}
