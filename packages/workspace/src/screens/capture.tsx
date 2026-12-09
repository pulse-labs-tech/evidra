// The session screen, one place from start to transcript, so the pill at its
// foot never moves: getting ready (the checks and "Start recording"), recording
// and paused (the transcript column says when the transcript comes; the rail
// holds AI realtime and Notes), then transcribing (the pill becomes the
// progress card). When the transcript is made while this page is open, the
// meeting opens on its Overview. Where nothing can be recorded (the browser),
// it shows the way to the desktop app.

import { appendNote, formatTime, noteLine } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Badge, cn, Heading, Input } from '@evidra/ui';
import { useQueryClient } from '@tanstack/react-query';
import { createRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { CaptureClock, useReadElapsed } from '../capture/capture-clock';
import {
  CaptureContext,
  DRAFT_NOTES,
  useCaptureProgress,
  useCaptureResult,
  useCaptureSend,
  useCaptureStatus,
} from '../capture/capture-context';
import type { CaptureRecorder } from '../capture/capture-machine';
import { LevelWave } from '../capture/level-wave';
import { FailedCard, ProcessingCard } from '../capture/processing-card';
import { ProcessingStages } from '../capture/processing-stages';
import { FloatingBar, RecordingControls } from '../capture/recording-controls';
import { SetupView } from '../capture/setup-view';
import { DesktopNeeded } from '../components/desktop-needed';
import { NotifyInvite } from '../components/notify-invite';
import { queries, useSaveNotes } from '../data/queries';
import { AiPanel } from '../meeting/ai-panel';
import { NotedPanel } from '../meeting/noted-panel';
import { SessionLayout, sessionBox, type SidePanel } from '../meeting/session-layout';
import { captureMessages } from '../messages/capture';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { useSpokenIn } from '../shell/use-spoken-in';

export const liveRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/capture/live',
  // a meeting link from the browser extension fills these in
  validateSearch: z.object({
    title: z.string().max(200).optional().catch(undefined),
    url: z.string().max(2000).optional().catch(undefined),
    /** what the setup offers first: recording (the default) or an audio file */
    mode: z.enum(['record', 'upload']).optional().catch(undefined),
  }),
  component: SessionScreen,
});

function SessionScreen() {
  const { recorder } = useServices().platform;
  const capture = useCaptureStatus();
  const search = liveRoute.useSearch();
  const navigate = useNavigate();
  const made = useCaptureResult()?.meetingId ?? null;
  // a meeting made while this page is open opens on its Overview; one made before does not
  const [madeBefore] = useState(made);
  const fresh = made !== null && made !== madeBefore;
  useEffect(() => {
    if (fresh)
      void navigate({
        to: '/meetings/$meetingId',
        params: { meetingId: made },
        search: { tab: 'overview' },
        replace: true,
      });
  }, [fresh, made, navigate]);

  if (!recorder) return <DesktopNeeded />;
  if (capture.recording || (capture.processing && !capture.ready) || fresh) {
    return <Session recorder={recorder} />;
  }
  return (
    <div
      className={cn(
        'relative flex flex-col overflow-hidden rounded-lg border border-line bg-surface',
        sessionBox,
        // no title above the setup on a phone: the box takes that room too
        'h-[calc(100dvh-13rem)]',
      )}
    >
      {/* keyed: a new link from the extension fills the form in afresh */}
      <SetupView
        key={`${search.title ?? ''}|${search.url ?? ''}`}
        recorder={recorder}
        prefill={search}
        mode={search.mode ?? 'record'}
        onMode={(mode) =>
          void navigate({
            to: '/capture/live',
            search: (prev) => ({ ...prev, mode: mode === 'record' ? undefined : mode }),
            replace: true,
          })
        }
      />
    </div>
  );
}

/** Recording, paused, transcribing or failed: the transcript column, the pill, the rail. */
function Session({ recorder }: { recorder: CaptureRecorder }) {
  const t = useMessages(captureMessages);
  const msg = useMessages(meetingMessages);
  const common = useMessages(commonMessages);
  const services = useServices();
  const client = useQueryClient();
  const capture = useCaptureStatus();
  const send = useCaptureSend();
  const readElapsed = useReadElapsed();
  const { openDialog, notify } = useUiActions();
  const saveNotes = useSaveNotes(DRAFT_NOTES);
  const upload = CaptureContext.useSelector((s) => s.context.method === 'upload');
  const [open, setOpen] = useState<'ai' | 'notes' | null>('notes');

  const bookmark = async () => {
    const seconds = readElapsed();
    // the notes as stored, even while the Notes panel (and its query) is closed
    const current = await client.ensureQueryData(queries.notes(services, DRAFT_NOTES));
    saveNotes.mutate(appendNote(current, noteLine(seconds, t.live.bookmark)));
    send({ type: 'MARK', kind: 'bookmark' });
    notify(t.live.bookmarked(formatTime(seconds)));
  };

  // an upload has no recording to take notes beside: no rail
  const panels: SidePanel<'ai' | 'notes'>[] = upload
    ? []
    : [
        { id: 'ai', label: msg.tabs.ai, icon: 'summary', content: <AiPanel /> },
        {
          id: 'notes',
          label: msg.tabs.notes,
          icon: 'edit',
          content: (
            <NotedPanel
              notesKey={DRAFT_NOTES}
              now={readElapsed}
              timeHint={msg.notes.recordingTime}
              onAdded={() => send({ type: 'MARK', kind: 'note' })}
            />
          ),
        },
      ];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {capture.recording ? (
            <Input
              aria-label={t.live.titleLabel}
              placeholder={common.untitledMeeting}
              maxLength={200}
              value={capture.title}
              onChange={(e) => send({ type: 'RENAME', title: e.target.value })}
              className="-ml-3 w-full max-w-xl border-transparent bg-transparent px-3 text-2xl font-semibold tracking-[-0.03em]"
            />
          ) : (
            <Heading level={1} className="min-h-11 truncate pt-1.5">
              {capture.title || common.untitledMeeting}
            </Heading>
          )}
        </div>
        <div className="flex flex-wrap gap-2 pt-2">
          <Badge icon="check">{t.live.consent}</Badge>
          <span title={t.live.onDeviceTip}>
            <Badge icon="shield">{t.live.onDevice}</Badge>
          </span>
        </div>
      </div>
      <SessionLayout
        label={msg.railLabel}
        panels={panels}
        open={upload ? null : open}
        onToggle={(id) => setOpen(open === id ? null : id)}
        className={sessionBox}
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <Heading className="flex-1">{msg.tabs.transcript}</Heading>
          <Badge icon="file">{msg.originalSource}</Badge>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-40 pt-10">
          {capture.recording ? (
            <Listening recorder={recorder} paused={capture.paused} />
          ) : (
            <Transcribing />
          )}
        </div>
        <FloatingBar>
          {capture.recording ? (
            <RecordingControls
              paused={capture.paused}
              meter={
                recorder.level ? (
                  <LevelWave recorder={recorder} paused={capture.paused} />
                ) : undefined
              }
              onBookmark={() => void bookmark()}
              onTogglePause={() => send({ type: capture.paused ? 'RESUME' : 'PAUSE' })}
              onStop={() => openDialog({ id: 'end-meeting' })}
            />
          ) : capture.failed ? (
            <FailedCard canRetry={capture.canRetry} />
          ) : (
            <ProcessingCard />
          )}
        </FloatingBar>
      </SessionLayout>
    </>
  );
}

/** While recording: the clock, what is being heard, and when the transcript comes. */
function Listening({ recorder, paused }: { recorder: CaptureRecorder; paused: boolean }) {
  const t = useMessages(captureMessages).live;
  const spokenIn = useSpokenIn();
  const method = CaptureContext.useSelector((s) => s.context.method);
  const wantsSystemAudio = CaptureContext.useSelector((s) => s.context.systemAudio);
  // what this device is really capturing: nothing is listed that is not recorded
  const sources = [
    t.microphone,
    ...(recorder.records(method) && recorder.systemAudio && wantsSystemAudio
      ? [t.systemAudio]
      : []),
  ];
  return (
    <div className="mx-auto flex max-w-md flex-col items-center text-center">
      <CaptureClock className="font-mono text-5xl font-medium tabular-nums tracking-tight" />
      <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-secondary">
        <span
          aria-hidden="true"
          className={cn(
            'h-2 w-2 rounded-full',
            paused ? 'bg-secondary' : 'bg-danger motion-safe:animate-pulse',
          )}
        />
        {paused ? t.resumeWhenReady : t.listening}
        <span aria-hidden="true">·</span>
        {sources.join(' + ')}
      </p>
      <Heading level={3} className="mt-10">
        {t.transcriptLater}
      </Heading>
      <p className="mt-2 text-sm leading-6 text-secondary">{t.explainer(spokenIn)}</p>
    </div>
  );
}

/** While transcribing: the steps, as far as they have come. */
function Transcribing() {
  const method = CaptureContext.useSelector((s) => s.context.method);
  const progress = useCaptureProgress();
  return (
    <div className="mx-auto max-w-md">
      <ProcessingStages method={method} progress={progress} />
      <div className="mt-6">
        <NotifyInvite />
      </div>
    </div>
  );
}
