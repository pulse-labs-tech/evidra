// Capture screens: the live recording and post-meeting processing. Both read
// the shared capture actor; with no active session they point back home.

import { formatTime, type Segment } from '@evidra/core';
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
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link } from '@tanstack/react-router';
import { CaptureClock, useReadElapsed } from '../capture/capture-clock';
import {
  CaptureContext,
  useCaptureProgress,
  useCaptureSend,
  useCaptureStatus,
} from '../capture/capture-context';
import { queries, useSaveNotes } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useUiActions } from '../shell/ui-state';
import { useOnline } from '../shell/use-online';

// notes taken while recording, before the meeting exists
const DRAFT_NOTES = 'capture-draft';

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
  const online = useOnline();
  const { openDialog, notify } = useUiActions();
  const { data: notes = '' } = useQuery(queries.notes(services, DRAFT_NOTES));
  const { data: segments } = useSuspenseQuery(queries.segments(services, 'product'));
  const saveNotes = useSaveNotes(DRAFT_NOTES);

  if (!capture.recording) return <NoSession text="No recording in progress" />;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Heading level={1}>{capture.title || 'Untitled meeting'}</Heading>
          <p className="mt-2 text-sm text-secondary">
            Audio capture is not connected yet · The transcript below is sample data
          </p>
        </div>
        <Badge icon="shield">Consent confirmed · Private</Badge>
      </div>
      <Panel className="mb-5 flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-2 text-sm font-semibold">
            {capture.paused ? (
              <Icon name="pause" />
            ) : (
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger motion-reduce:animate-none" />
            )}
            {capture.paused ? 'Paused' : 'Recording'}
          </span>
          <CaptureClock className="font-mono text-sm tabular-nums" />
          <Badge icon="shield" tone={online ? 'neutral' : 'warning'}>
            {online ? 'On this device' : 'Offline · Will sync'}
          </Badge>
        </div>
        <Button
          icon={capture.paused ? 'play' : 'pause'}
          variant="secondary"
          onClick={() => send({ type: capture.paused ? 'RESUME' : 'PAUSE' })}
        >
          {capture.paused ? 'Resume' : 'Pause'}
        </Button>
      </Panel>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel className="p-6">
          <Heading>Live transcript</Heading>
          <p className="mt-2 text-sm text-secondary">Updated in calm, readable chunks</p>
          <LiveTranscript segments={segments} />
        </Panel>
        <Panel className="p-5">
          <div className="flex items-center gap-2">
            <Icon name="spark" className="text-ai" />
            <Heading level={3}>Meeting assistant</Heading>
          </div>
          <p className="mt-4 text-sm leading-6 text-secondary">
            Suggestions are not confirmed facts. Review after the meeting.
          </p>
          <Heading level={3} className="mt-6">
            Suggested next step
          </Heading>
          <p className="mt-3 text-sm leading-6">Prepare API contract · Minh Tran</p>
          <Badge tone="ai">AI suggestion</Badge>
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
      <Panel className="mt-5 flex flex-wrap items-center justify-between gap-4 p-4">
        <Button
          icon="bookmark"
          variant="secondary"
          onClick={() => {
            const at = formatTime(readElapsed());
            const mark = `Bookmark at ${at}`;
            saveNotes.mutate(notes ? `${notes}\n${mark}` : mark);
            notify(`Bookmark saved at ${at}`);
          }}
        >
          Bookmark
        </Button>
        <Button variant="secondary" onClick={() => openDialog({ id: 'end-meeting' })}>
          End meeting
        </Button>
      </Panel>
    </>
  );
}

// A new chunk every 8 recorded seconds; re-renders only when one arrives.
function LiveTranscript({ segments }: { segments: Segment[] }) {
  const chunks = CaptureContext.useSelector((s) => 1 + Math.floor(s.context.elapsed / 8));
  return (
    <div aria-live="polite">
      {segments.slice(0, Math.min(segments.length, chunks)).map((s) => (
        <article className="mt-7" key={s.startSeconds}>
          <div className="mb-2 flex items-center gap-3">
            <span className="text-sm font-semibold">{s.speaker}</span>
            <span className="font-mono text-xs text-secondary">{formatTime(s.startSeconds)}</span>
          </div>
          <p className="max-w-prose text-base leading-7">{s.text}</p>
        </article>
      ))}
    </div>
  );
}

const STAGES = [
  'Recording uploaded',
  'Audio normalized',
  'Transcribing',
  'Identifying speakers',
  'Generating cited summary',
  'Extracting action items',
];

function ProcessingScreen() {
  const { processing, title } = useCaptureStatus();
  const progress = useCaptureProgress();
  if (!processing) return <NoSession text="Nothing is processing" />;
  const done = progress >= 100;

  return (
    <div className="mx-auto max-w-2xl">
      {!done && <ProcessingChip label={`Processing · ${progress}%`} className="mb-4" />}
      <PageTitle
        text={done ? 'Your transcript is ready' : `Preparing ${title || 'your meeting'}`}
        description="You can leave this screen. Progress continues in the background."
      />
      <Panel className="p-6">
        <div className="mb-5 flex gap-2 text-sm text-secondary">
          <Icon name="shield" />
          Your meeting data is safe.
        </div>
        <ol>
          {STAGES.map((stage, i) => {
            const complete = progress >= (i + 1) * 15;
            const active = !complete && progress >= i * 15;
            return (
              <li key={stage} className="flex items-center gap-3 border-b border-line py-4 text-sm">
                {complete ? (
                  <Icon name="check" className="text-success" />
                ) : (
                  <span className="h-5 w-5 rounded-full border-2 border-line-strong" />
                )}
                <span className="flex-1">{stage}</span>
                <span className="text-xs text-secondary">
                  {complete ? 'Complete' : active ? 'Active' : 'Queued'}
                </span>
              </li>
            );
          })}
        </ol>
        <progress
          aria-label="Meeting processing"
          value={progress}
          max={100}
          className="mt-6 h-2 w-full"
        />
        <p className="mt-2 text-right font-mono text-xs text-secondary">{progress}%</p>
        {progress >= 50 && (
          <Link
            to="/meetings/$meetingId"
            params={{ meetingId: 'product' }}
            className={`${buttonClass('primary')} mt-5`}
          >
            <Icon name="file" />
            Open transcript
          </Link>
        )}
        {done && (
          <div className="mt-5 rounded-lg bg-warning-subtle p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-warning">
              <Icon name="warning" />
              Partial success · Jira sync failed
            </p>
            <p className="mt-2 text-sm leading-6">
              Your transcript and summary are available. Only the external sync needs attention.
            </p>
            <Link
              to="/automations"
              search={{ tab: 'history' }}
              className={`${buttonClass('secondary')} mt-3`}
            >
              Review failed step
            </Link>
          </div>
        )}
      </Panel>
    </div>
  );
}
