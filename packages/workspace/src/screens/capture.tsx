// Capture screens: the live recording and post-meeting processing. Both read
// the shared capture actor; with no active session they point back home.

import { formatTime } from '@evidra/core';
import {
  Badge,
  Button,
  buttonClass,
  field,
  Heading,
  Icon,
  Panel,
  ProcessingChip,
} from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { createRoute, Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { useReadElapsed } from '../capture/capture-clock';
import {
  CaptureContext,
  DRAFT_NOTES,
  useCaptureError,
  useCaptureProgress,
  useCaptureResult,
  useCaptureSend,
  useCaptureStatus,
} from '../capture/capture-context';
import type { CaptureMethod, CaptureRecorder } from '../capture/capture-machine';
import { RecordingControls } from '../capture/recording-controls';
import { queries, useSaveNotes } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useUiActions } from '../shell/ui-state';

export const liveRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/capture/live',
  component: LiveScreen,
});

export const processingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/capture/processing',
  component: ProcessingScreen,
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
  const { data: notes = '' } = useQuery(queries.notes(services, DRAFT_NOTES));
  const saveNotes = useSaveNotes(DRAFT_NOTES);
  const recorder = services.platform.recorder;

  if (!capture.recording) return <NoSession text="No recording in progress" />;

  const bookmark = () => {
    const at = formatTime(readElapsed());
    const mark = `[${at}] Bookmarked moment`;
    saveNotes.mutate(notes ? `${notes}\n${mark}` : mark);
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
        <div>
          <Heading level={1}>{capture.title || 'Untitled meeting'}</Heading>
          <p className="mt-2 text-sm text-secondary">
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
            <Heading>Transcript</Heading>
            <Badge icon={capture.paused ? 'pause' : 'mic'}>
              {capture.paused ? 'Paused' : 'Recording'}
            </Badge>
          </div>
          <p className="mt-3 max-w-prose text-sm leading-6 text-secondary">
            When you end the meeting, PhoWhisper transcribes the recording in Vietnamese on this
            computer, with a timestamp for every passage. Nothing leaves the device. Without a GPU
            this takes about as long as the meeting itself.
          </p>
          {controls}
        </Panel>
        <Panel className="p-5">
          <div className="flex items-center gap-2">
            <Icon name="spark" className="text-ai" />
            <Heading level={3}>Meeting assistant</Heading>
          </div>
          <p className="mt-4 text-sm leading-6 text-secondary">
            AI suggestions are not connected yet. Notes you take here stay with the meeting.
          </p>
          <label className="mt-6 block text-sm font-medium">
            Quick note
            <textarea
              aria-label="Live meeting note"
              value={notes}
              onChange={(e) => saveNotes.mutate(e.target.value)}
              className={`${field} mt-2 min-h-32 w-full py-3`}
            />
          </label>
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
    <span className="flex items-center gap-2 text-xs text-secondary">
      <Icon name="mic" className="h-4 w-4" />
      <span className="sr-only">Input level</span>
      <span aria-hidden="true" className="h-1.5 w-20 overflow-hidden rounded-full bg-subtle">
        <span ref={bar} className="block h-full origin-left scale-x-0 rounded-full bg-success" />
      </span>
    </span>
  );
}

/** On-device stages, each complete once progress passes `at`. */
const deviceStages = (method: CaptureMethod) => [
  {
    label:
      method === 'upload'
        ? 'Audio read from the file on this device'
        : 'Recording saved on this device',
    at: 2,
  },
  { label: 'Speech model loaded', at: 5 },
  { label: 'Transcribing in Vietnamese (PhoWhisper)', at: 100 },
];

type StageState = 'Complete' | 'Active' | 'Queued' | 'Not connected yet';

function Stage({ label, state }: { label: string; state: StageState }) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-4 text-sm">
      {state === 'Complete' ? (
        <Icon name="check" className="text-success" />
      ) : (
        <span className="h-5 w-5 rounded-full border-2 border-line-strong" />
      )}
      <span className="flex-1">{label}</span>
      <span className="text-xs text-secondary">{state}</span>
    </li>
  );
}

function ProcessingFailed({ title, canRetry }: { title: string; canRetry: boolean }) {
  const error = useCaptureError();
  const send = useCaptureSend();
  const navigate = useNavigate();
  const upload = CaptureContext.useSelector((s) => s.context.method === 'upload');
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle
        text={canRetry ? 'The transcript could not be made' : 'Recording did not start'}
        description={title || 'Untitled meeting'}
      />
      <Panel className="p-6">
        <p className="flex items-start gap-2 text-sm leading-6">
          <Icon name="warning" className="mt-0.5 shrink-0 text-warning" />
          {error}
        </p>
        {canRetry && (
          <p className="mt-2 text-sm leading-6 text-secondary">
            {upload
              ? 'Try again once the problem is fixed, or discard this upload.'
              : 'The recording is kept on this device until you try again or discard it.'}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          {canRetry && (
            <Button variant="primary" onClick={() => send({ type: 'RETRY' })}>
              Try again
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              send({ type: 'DISMISS' });
              void navigate({ to: '/' });
            }}
          >
            {!canRetry ? 'Back to Home' : upload ? 'Discard upload' : 'Discard recording'}
          </Button>
        </div>
      </Panel>
    </div>
  );
}

function ProcessingScreen() {
  const { processing, failed, canRetry, title } = useCaptureStatus();
  const progress = useCaptureProgress();
  const result = useCaptureResult();
  const method = CaptureContext.useSelector((s) => s.context.method);
  if (!processing) return <NoSession text="Nothing is processing" />;
  if (failed) return <ProcessingFailed title={title} canRetry={canRetry} />;
  const done = progress >= 100;
  const timing = result?.timing;

  return (
    <div className="mx-auto max-w-2xl">
      {!done && <ProcessingChip label={`Processing · ${progress}%`} className="mb-4" />}
      <PageTitle
        text={done ? 'Your transcript is ready' : `Preparing ${title || 'your meeting'}`}
        description={
          done && timing
            ? `Transcribed ${formatTime(timing.audioSeconds)} of audio in ${formatTime(timing.processingSeconds)} on this device.`
            : 'You can leave this screen. Progress continues in the background.'
        }
      />
      <Panel className="p-6">
        <div className="mb-5 flex gap-2 text-sm text-secondary">
          <Icon name="shield" />
          Audio and transcript stay on this device.
        </div>
        <ol>
          {deviceStages(method).map(({ label, at }, i, stages) => {
            const before = stages[i - 1]?.at ?? 0;
            const state = progress >= at ? 'Complete' : progress >= before ? 'Active' : 'Queued';
            return <Stage key={label} label={label} state={state} />;
          })}
          <Stage label="Speakers, summary and action items" state="Not connected yet" />
        </ol>
        <progress
          aria-label="Meeting processing"
          value={progress}
          max={100}
          className="mt-6 h-2 w-full"
        />
        <p className="mt-2 text-right font-mono text-xs text-secondary">{progress}%</p>
        {done && result && (
          <Link
            to="/meetings/$meetingId"
            params={{ meetingId: result.meetingId }}
            className={`${buttonClass('primary')} mt-5`}
          >
            <Icon name="file" />
            Open transcript
          </Link>
        )}
      </Panel>
    </div>
  );
}
