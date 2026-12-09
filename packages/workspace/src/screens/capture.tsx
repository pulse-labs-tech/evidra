// The recording screen: the transcript column says when the transcript comes,
// the pill at its foot holds the controls, and the rail holds AI realtime and
// Notes. Starting is the New meeting dialog and transcribing is its own dialog
// (dialogs/processing.tsx), not a page: with no recording this points back
// home, and a recording that could not start says why in that dialog.

import { appendNote, formatTime, noteLine } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Badge, cn, Heading, Input } from '@evidra/ui';
import { useQueryClient } from '@tanstack/react-query';
import { createRoute, Navigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { CaptureClock, useReadElapsed } from '../capture/capture-clock';
import {
  CaptureContext,
  DRAFT_NOTES,
  useCaptureSend,
  useCaptureStatus,
} from '../capture/capture-context';
import type { CaptureRecorder } from '../capture/capture-machine';
import { LevelWave } from '../capture/level-wave';
import { FloatingBar, RecordingControls } from '../capture/recording-controls';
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
  component: SessionScreen,
});

function SessionScreen() {
  const { recorder } = useServices().platform;
  const { recording, failed } = useCaptureStatus();
  const { openDialog } = useUiActions();
  useEffect(() => {
    if (failed) openDialog({ id: 'processing' });
  }, [failed, openDialog]);
  if (!recorder || !recording) return <Navigate to="/" replace />;
  return <Session recorder={recorder} />;
}

/** Recording or paused: the transcript column, the pill, the rail. */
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
  const [open, setOpen] = useState<'ai' | 'notes' | null>('notes');

  const bookmark = async () => {
    const seconds = readElapsed();
    // the notes as stored, even while the Notes panel (and its query) is closed
    const current = await client.ensureQueryData(queries.notes(services, DRAFT_NOTES));
    saveNotes.mutate(appendNote(current, noteLine(seconds, t.live.bookmark)));
    send({ type: 'MARK', kind: 'bookmark' });
    notify(t.live.bookmarked(formatTime(seconds)));
  };

  const panels: SidePanel<'ai' | 'notes'>[] = [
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
          <Input
            aria-label={t.live.titleLabel}
            placeholder={common.untitledMeeting}
            maxLength={200}
            value={capture.title}
            onChange={(e) => send({ type: 'RENAME', title: e.target.value })}
            className="-ml-3 w-full max-w-xl border-transparent bg-transparent px-3 text-2xl font-semibold tracking-[-0.03em]"
          />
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
        open={open}
        onToggle={(id) => setOpen(open === id ? null : id)}
        className={sessionBox}
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <Heading className="flex-1">{msg.tabs.transcript}</Heading>
          <Badge icon="file">{msg.originalSource}</Badge>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-40 pt-10">
          <Listening recorder={recorder} paused={capture.paused} />
        </div>
        <FloatingBar>
          <RecordingControls
            paused={capture.paused}
            meter={
              recorder.level ? <LevelWave recorder={recorder} paused={capture.paused} /> : undefined
            }
            onBookmark={() => void bookmark()}
            onTogglePause={() => send({ type: capture.paused ? 'RESUME' : 'PAUSE' })}
            onStop={() => openDialog({ id: 'end-meeting' })}
          />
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
