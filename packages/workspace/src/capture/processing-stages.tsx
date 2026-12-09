// The on-device processing steps and progress bar shown in the processing dialog.

import { useMessages } from '@evidra/i18n';
import { Icon } from '@evidra/ui';
import { captureMessages } from '../messages/capture';
import { useMainLanguage, useSpokenIn } from '../shell/use-spoken-in';
import type { CaptureMethod } from './capture-machine';

/** On-device stages, each complete once progress passes `at`. */
const deviceStages = (
  method: CaptureMethod,
  t: {
    uploadRead: string;
    recordingSaved: string;
    modelLoaded: string;
    listening: string;
    transcribing: (spokenIn: string) => string;
  },
  { spokenIn, listens }: { spokenIn: string; listens: boolean },
) => [
  { label: method === 'upload' ? t.uploadRead : t.recordingSaved, at: 2 },
  { label: t.modelLoaded, at: 5 },
  // with no main language chosen the recording is listened to for the languages spoken first
  ...(listens ? [{ label: t.listening, at: 10 }] : []),
  { label: t.transcribing(spokenIn), at: 100 },
];

type StageState = 'complete' | 'active' | 'queued' | 'notConnected';

function Stage({ label, state }: { label: string; state: StageState }) {
  const states = useMessages(captureMessages).stages.states;
  return (
    <li className="flex items-center gap-3 border-b border-line py-4 text-sm">
      {state === 'complete' ? (
        <Icon name="check" className="text-success" />
      ) : (
        <span className="h-5 w-5 rounded-full border-2 border-line-strong" />
      )}
      <span className="flex-1">{label}</span>
      <span className="text-xs text-secondary">{states[state]}</span>
    </li>
  );
}

export function ProcessingStages({
  method,
  progress,
}: {
  method: CaptureMethod;
  progress: number;
}) {
  const t = useMessages(captureMessages).stages;
  const spokenIn = useSpokenIn();
  const listens = useMainLanguage() === 'auto';
  return (
    <>
      <ol>
        {deviceStages(method, t, { spokenIn, listens }).map(({ label, at }, i, stages) => {
          const before = stages[i - 1]?.at ?? 0;
          const state = progress >= at ? 'complete' : progress >= before ? 'active' : 'queued';
          return <Stage key={at} label={label} state={state} />;
        })}
        <Stage label={t.later} state="notConnected" />
      </ol>
      <progress
        aria-label={t.progressLabel}
        value={progress}
        max={100}
        className="mt-6 h-2 w-full"
      />
      <p className="mt-2 text-right font-mono text-xs text-secondary">{progress}%</p>
    </>
  );
}
