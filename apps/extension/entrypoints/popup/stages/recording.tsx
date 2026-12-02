import { formatTime } from '@evidra/core';
import { Badge, Button, Heading, Icon } from '@evidra/ui';
import type { CaptureSettings } from '../settings';

const BARS = ['h-3', 'h-6', 'h-4', 'h-10', 'h-7', 'h-12'];

export function RecordingStage({
  title,
  elapsed,
  paused,
  settings,
  onPause,
  onResume,
  onBookmark,
  onEnd,
}: {
  title: string;
  elapsed: number;
  paused: boolean;
  settings: CaptureSettings;
  onPause: () => void;
  onResume: () => void;
  onBookmark: (at: string) => void;
  onEnd: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between">
        <Badge icon="shield">Private session</Badge>
        <span className="flex items-center gap-1.5 text-xs font-medium">
          <span className={`h-2 w-2 rounded-full ${paused ? 'bg-line-strong' : 'bg-danger'}`} />
          {paused ? 'Paused' : 'Recording'}
        </span>
      </div>
      <Heading className="mt-5 truncate">{title}</Heading>
      <p className="mt-5 text-center font-mono text-4xl font-medium tracking-tight" role="timer">
        {formatTime(elapsed)}
      </p>
      <div aria-hidden="true" className="my-5 flex h-14 items-center justify-center gap-1">
        {Array.from({ length: 35 }, (_, i) => (
          <span
            key={i}
            className={`w-1 rounded-full ${paused ? 'bg-wave' : 'bg-action'} ${BARS[i % BARS.length]}`}
          />
        ))}
      </div>
      <div className="mb-5 flex items-center justify-center gap-4 text-xs text-secondary">
        <span className="flex gap-1">
          <Icon name="mic" className="h-3.5 w-3.5" />
          {settings.mic ? 'Mic on' : 'Mic off'}
        </span>
        <span className="flex gap-1">
          <Icon name="panel" className="h-3.5 w-3.5" />
          {settings.tabAudio ? 'Tab audio on' : 'Tab audio off'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          icon={paused ? 'play' : 'pause'}
          onClick={paused ? onResume : onPause}
        >
          {paused ? 'Resume' : 'Pause'}
        </Button>
        <Button variant="secondary" icon="bookmark" onClick={() => onBookmark(formatTime(elapsed))}>
          Bookmark
        </Button>
      </div>
      <Button className="mt-3 w-full border border-line text-danger" onClick={onEnd}>
        End recording
      </Button>
    </>
  );
}

export function ConfirmStage({
  elapsed,
  onEnd,
  onContinue,
}: {
  elapsed: number;
  onEnd: () => void;
  onContinue: () => void;
}) {
  return (
    <>
      <Badge icon="mic">Recording session</Badge>
      <Heading className="mt-4">End this recording?</Heading>
      <p className="my-4 text-sm leading-7 text-secondary">
        The session ends at {formatTime(elapsed)} and processing starts.
      </p>
      <Button variant="danger" className="w-full" onClick={onEnd}>
        End & process recording
      </Button>
      <Button className="mt-2 w-full" onClick={onContinue}>
        Continue recording
      </Button>
    </>
  );
}
