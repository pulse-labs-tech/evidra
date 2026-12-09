// A meeting's title, with a rename form in its place while editing. Every place
// that shows the title reads the same query, so a rename shows everywhere.

import { useMessages } from '@evidra/i18n';
import { Button, cn, Heading, Input } from '@evidra/ui';
import { useState } from 'react';
import { useRenameMeeting } from '../data/queries';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';

export function MeetingTitle({
  meetingId,
  title,
  className,
}: {
  meetingId: string;
  title: string;
  className?: string;
}) {
  const msg = useMessages(meetingMessages);
  const common = useMessages(commonMessages);
  const rename = useRenameMeeting(meetingId);
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <div className={cn('flex items-start gap-1', className)}>
        <Heading level={3} className="min-w-0 break-words pt-1.5">
          <button
            type="button"
            onClick={() => setDraft(title)}
            className="rounded-sm text-left outline-none transition-colors duration-150 hover:text-accent focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none"
          >
            {title}
          </button>
        </Heading>
        <Button
          icon="edit"
          aria-label={msg.rename}
          className="-my-1 h-9 min-h-9 w-9 shrink-0 text-secondary [&_svg]:h-4 [&_svg]:w-4"
          onClick={() => setDraft(title)}
        />
      </div>
    );
  }
  return (
    <form
      className={cn('flex flex-wrap items-center gap-2', className)}
      onSubmit={(e) => {
        e.preventDefault();
        if (!draft.trim() || draft.trim() === title) return setDraft(null);
        rename.mutate(draft, { onSuccess: () => setDraft(null) });
      }}
    >
      <Input
        aria-label={msg.titleLabel}
        autoFocus
        required
        maxLength={200}
        className="w-full font-semibold"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            setDraft(null);
          }
        }}
      />
      <Button type="submit" variant="primary" disabled={rename.isPending}>
        {common.save}
      </Button>
      <Button type="button" onClick={() => setDraft(null)}>
        {common.cancel}
      </Button>
    </form>
  );
}
