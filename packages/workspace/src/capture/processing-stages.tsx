// The on-device processing steps and progress bar, shared by the processing
// screen and the processing dialog.

import { Icon } from '@evidra/ui';
import type { CaptureMethod } from './capture-machine';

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

export function ProcessingStages({
  method,
  progress,
}: {
  method: CaptureMethod;
  progress: number;
}) {
  return (
    <>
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
    </>
  );
}
