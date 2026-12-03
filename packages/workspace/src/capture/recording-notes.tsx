// Beside the live transcript: the moments the assistant flags, each linked to
// the turn it came from, and the reader's own notes. The flagged moments are
// samples: no AI service is connected yet.

import { formatTime, SAMPLE_CONVERSATION, SAMPLE_LIVE_NOTES } from '@evidra/core';
import { Badge, Button, cn, field, Heading, Icon, Panel } from '@evidra/ui';
import { CaptureContext } from './capture-context';
import { chunksAt } from './live-transcript';

export function RecordingNotes({
  paused,
  notes,
  onNotesChange,
  onViewSource,
}: {
  paused: boolean;
  notes: string;
  onNotesChange: (text: string) => void;
  onViewSource: (seconds: number) => void;
}) {
  // the turns on screen decide which flagged moments exist yet
  const heard = CaptureContext.useSelector((s) => {
    const shown = SAMPLE_CONVERSATION[chunksAt(s.context.elapsed) - 1];
    return shown?.startSeconds ?? 0;
  });
  const available = SAMPLE_LIVE_NOTES.filter((n) => n.sourceSeconds <= heard);

  return (
    <Panel className="flex min-w-0 flex-col self-start overflow-hidden xl:max-h-[calc(100dvh-15rem)] xl:min-h-[520px]">
      <div className="shrink-0 border-b border-line p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-ai-subtle p-2 text-ai">
              <Icon name="spark" />
            </span>
            <Heading level={3}>Key moments</Heading>
          </div>
          <Badge tone="ai">{available.length} sample</Badge>
        </div>
        <p className="mt-2 text-sm leading-6 text-secondary">
          Linked to the conversation. Suggestions, not confirmed facts.
        </p>
      </div>
      <div
        role="list"
        aria-label="Key moments"
        // a scrollable region must take focus so the keyboard can scroll it
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="max-h-[420px] min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus xl:max-h-none"
      >
        {paused && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-subtle p-3 text-sm text-secondary">
            <Icon name="pause" className="mt-0.5 h-4 w-4" />
            <p>
              <span className="font-medium text-ink">Recording paused</span>
              <br />
              Suggestions continue when you resume.
            </p>
          </div>
        )}
        {!available.length && (
          <div className="my-4 rounded-xl border border-dashed border-line-strong px-4 py-6 text-center">
            <Icon name="spark" className="mx-auto mb-3 text-ai" />
            <p className="text-sm font-medium">No key moments yet</p>
            <p className="mt-2 text-sm leading-6 text-secondary">
              Actions, decisions and key dates appear here as they come up.
            </p>
          </div>
        )}
        {available.map((n) => (
          <article
            key={n.id}
            role="listitem"
            aria-label={`${n.kind}: ${n.title}`}
            className="min-w-0 border-b border-line py-3 last:border-0 [overflow-wrap:anywhere]"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2">
              <span className="text-xs font-medium text-secondary">{n.kind}</span>
              <Button
                className="group -mr-2 px-2 font-mono text-xs text-action"
                aria-label={`View source for ${n.title} at ${formatTime(n.sourceSeconds)}`}
                onClick={() => onViewSource(n.sourceSeconds)}
              >
                {formatTime(n.sourceSeconds)}
                <Icon
                  name="arrow"
                  className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                />
              </Button>
            </div>
            <h4 className="text-sm font-semibold leading-6">{n.title}</h4>
            <p className="mt-1 text-sm leading-6 text-secondary">{n.detail}</p>
          </article>
        ))}
      </div>
      <div className="shrink-0 border-t border-line p-4">
        <label htmlFor="live-personal-notes" className="text-sm font-semibold">
          Your notes
        </label>
        <textarea
          id="live-personal-notes"
          rows={5}
          aria-describedby="live-notes-storage"
          placeholder="Add a thought, question, or follow-up…"
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          className={cn(
            field,
            'mt-2 block h-32 w-full resize-none overflow-y-auto py-3 leading-6 [overflow-wrap:anywhere]',
          )}
        />
        <p id="live-notes-storage" className="mt-2 text-xs leading-5 text-secondary">
          Saved on this device · Not shared
        </p>
      </div>
    </Panel>
  );
}
