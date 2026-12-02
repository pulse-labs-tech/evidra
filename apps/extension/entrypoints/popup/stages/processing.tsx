import { Button, Heading, Icon, ProcessingChip } from '@evidra/ui';

const STEPS = ['Recording saved', 'Transcript prepared', 'Summary generated'];

export function ProcessingStage({
  progress,
  done,
  onOpen,
  onBack,
}: {
  progress: number;
  done: boolean;
  onOpen: () => void;
  onBack: () => void;
}) {
  return (
    <>
      {done ? (
        <span className="mb-4 inline-flex rounded-xl bg-success-subtle p-3 text-success">
          <Icon name="check" className="h-7 w-7" />
        </span>
      ) : (
        <ProcessingChip label={`Processing · ${progress}%`} className="mb-4" />
      )}
      <Heading>{done ? 'Your conversation, captured.' : 'Preparing your meeting'}</Heading>
      <p className="mt-3 text-sm leading-6 text-secondary">
        {done
          ? 'The transcript and summary are ready in your workspace.'
          : 'Keep this popup open until processing finishes.'}
      </p>
      <ul className="my-5 space-y-4">
        {STEPS.map((s, i) => {
          const complete = progress >= (i + 1) * 30;
          return (
            <li key={s} className="flex items-center gap-2 text-sm">
              <Icon
                name={complete ? 'check' : 'clock'}
                className={complete ? 'text-success' : 'text-secondary'}
              />
              {s}
            </li>
          );
        })}
      </ul>
      <progress value={progress} max={100} aria-label="Processing" className="h-2 w-full" />
      <p className="mb-5 mt-1 text-right font-mono text-xs text-secondary">{progress}%</p>
      <Button variant="primary" className="w-full" icon="arrow" onClick={onOpen} disabled={!done}>
        Open in workspace
      </Button>
      <Button className="mt-2 w-full" onClick={onBack}>
        Back to meeting
      </Button>
    </>
  );
}
