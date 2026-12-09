// A meeting as a picture card (Meetings grid, Home's recent meetings): the
// cover with where it came from and how long it ran, then title and date.
// The cover lifts toward the pointer by scaling inside its clipped frame.

import { formatMeetingDate, type Meeting } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { coverLink, Icon, MeetingCover } from '@evidra/ui';
import { Link } from '@tanstack/react-router';
import { commonMessages } from '../messages/common';
import { meetingsMessages } from '../messages/meetings';
import { sourceGlyph } from './source-glyph';

export function MeetingCard({ meeting: m }: { meeting: Meeting }) {
  const t = useMessages(meetingsMessages);
  const common = useMessages(commonMessages);
  const locale = useLocale();
  return (
    <Link to="/meetings/$meetingId" params={{ meetingId: m.id }} className={coverLink}>
      <span className="relative block aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-subtle">
        <MeetingCover
          seed={m.id}
          cover={m.cover}
          className="transition-transform duration-500 ease-out-expo group-hover:scale-105 motion-reduce:transition-none"
        />
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink">
          <Icon name={sourceGlyph(m.tag)} className="h-3.5 w-3.5 text-accent" />
          {common.tag(m.tag)}
        </span>
        <span className="absolute bottom-3 right-3 rounded-full bg-surface px-2.5 py-1 font-mono text-xs tabular-nums text-ink">
          {t.minutes(m.durationMinutes)}
        </span>
      </span>
      <span className="mt-3 line-clamp-2 block break-words font-semibold leading-snug text-ink decoration-line-strong underline-offset-4 group-hover:underline">
        {m.title}
      </span>
      <span className="mt-1 line-clamp-2 block text-sm text-secondary">
        {formatMeetingDate(m.startedAt, locale)}
        {m.participants.length > 0 && ` · ${common.participants(m.participants.length)}`}
      </span>
    </Link>
  );
}
