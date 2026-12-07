// The live recording screen. It reads the shared capture actor; with no active
// session it points back home. Processing after the meeting ends is a dialog
// (dialogs/processing.tsx), not a page.

import { formatTime } from '@evidra/core';
import { Badge, buttonClass, field, Heading, Icon, Input, Panel } from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { createRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { CaptureClock, useReadElapsed } from '../capture/capture-clock';
import {
  CaptureContext,
  DRAFT_NOTES,
  useCaptureSend,
  useCaptureStatus,
} from '../capture/capture-context';
import type { CaptureRecorder } from '../capture/capture-machine';
import { RecordingControls } from '../capture/recording-controls';
import { queries, useSaveNotes } from '../data/queries';
import { useAutosavedText } from '../meeting/use-autosaved-text';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export const liveRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/capture/live',
  component: LiveScreen,
});

function NoSession({ text }: { text: string }) {
  return (
    <Panel className="mx-auto max-w-lg p-10 text-center">
      <Heading>{text}</Heading>
      <Link to="/" className={`${buttonClass('secondary')} mt-5`}>
        Back to Home
      </Link>
    </Panel>
  );
}

function LiveScreen() {
  const services = useServices();
  const capture = useCaptureStatus();
  const send = useCaptureSend();
  const readElapsed = useReadElapsed();
  const { openDialog, notify } = useUiActions();
  const { data: savedNotes = '' } = useQuery(queries.notes(services, DRAFT_NOTES));
  const saveNotes = useSaveNotes(DRAFT_NOTES);
  // saved once typing pauses: each save writes the whole workspace
  const [notes, setNotes] = useAutosavedText(savedNotes, (text) => saveNotes.mutate(text));
  const recorder = services.platform.recorder;
  const method = CaptureContext.useSelector((s) => s.context.method);
  const wantsSystemAudio = CaptureContext.useSelector((s) => s.context.systemAudio);

  if (!capture.recording) return <NoSession text="No recording in progress" />;

  // what this device is really capturing: nothing is listed that is not recorded
  const captures = recorder?.records(method) ?? false;
  const sources = [
    'Microphone',
    ...(captures && recorder?.systemAudio && wantsSystemAudio ? ['System audio'] : []),
  ];

  const bookmark = () => {
    const at = formatTime(readElapsed());
    const mark = `[${at}] Bookmarked moment`;
    setNotes((text) => (text ? `${text}\n${mark}` : mark));
    notify(`Bookmark added at ${at} · Saved in your notes`);
  };

  const controls = (
    <RecordingControls
      paused={capture.paused}
      meter={recorder?.level ? <InputLevel recorder={recorder} /> : undefined}
      onBookmark={bookmark}
      onTogglePause={() => send({ type: capture.paused ? 'RESUME' : 'PAUSE' })}
      onStop={() => openDialog({ id: 'end-meeting' })}
    />
  );

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <Input
            aria-label="Meeting title"
            placeholder="Untitled meeting"
            maxLength={200}
            value={capture.title}
            onChange={(e) => send({ type: 'RENAME', title: e.target.value })}
            className="-ml-3 w-full max-w-xl border-transparent bg-transparent px-3 text-2xl font-bold tracking-tight"
          />
          <p className="mt-1 text-sm text-secondary">
            Recording on this device · The transcript is made when the meeting ends
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge icon="check">Consent confirmed</Badge>
          {/* a recording never leaves the device, online or not */}
          <Badge icon="shield">On this device</Badge>
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel className="flex flex-col p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Heading>Recording</Heading>
            <Badge icon={capture.paused ? 'pause' : 'mic'}>
              {capture.paused ? 'Paused' : 'Recording'}
            </Badge>
          </div>
          <div className="flex flex-col items-center py-10 text-center">
            <CaptureClock className="font-mono text-5xl font-medium tabular-nums tracking-tight" />
            <p className="mt-3 flex items-center gap-2 text-sm text-secondary">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-full ${capture.paused ? 'bg-secondary' : 'bg-danger motion-safe:animate-pulse'}`}
              />
              {capture.paused ? 'Paused · Resume when you are ready' : 'Listening'}
              {captures && <span aria-hidden="true">·</span>}
              {captures && sources.join(' + ')}
            </p>
          </div>
          <p className="max-w-prose text-sm leading-6 text-secondary">
            When you end the meeting, PhoWhisper transcribes the recording in Vietnamese on this
            computer, with a timestamp for every passage. Nothing leaves the device. Without a GPU
            this takes about as long as the meeting itself.
          </p>
          {controls}
        </Panel>
        <Panel className="p-5">
          <div className="flex items-center gap-2">
            <Icon name="summary" className="text-secondary" />
            <Heading level={3}>Meeting assistant</Heading>
          </div>
          <p className="mt-4 text-sm leading-6 text-secondary">
            AI suggestions are not connected yet. Notes you take here stay with the meeting.
          </p>
          <label className="mt-6 block text-sm font-medium">
            Your notes
            <textarea
              aria-label="Live meeting note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={`${field} mt-2 min-h-32 w-full py-3`}
            />
          </label>
          <p className="mt-2 text-xs leading-5 text-secondary">Saved on this device · Not shared</p>
        </Panel>
      </div>
    </>
  );
}

// The microphone level, drawn in animation frames straight to the bar's style:
// it changes ~10× a second and must not re-render anything.
function InputLevel({ recorder }: { recorder: CaptureRecorder }) {
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      // speech RMS sits around 0.02–0.2: a square root spreads it across the bar
      const level = Math.min(1, Math.sqrt(recorder.level?.() ?? 0) * 1.8);
      if (bar.current) bar.current.style.transform = `scaleX(${level})`;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [recorder]);
  return (
    <span className="flex items-center gap-2 text-xs">
      <Icon name="mic" className="h-4 w-4" />
      <span className="sr-only">Input level</span>
      <span aria-hidden="true" className="h-1.5 w-16 overflow-hidden rounded-full bg-current/15">
        <span ref={bar} className="block h-full origin-left scale-x-0 rounded-full bg-current" />
      </span>
    </span>
  );
}
