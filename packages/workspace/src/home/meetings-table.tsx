// The meetings as a table: name, how much of its action items is done, when it
// was made, and whether it needs anything. Search narrows it; "⋯" deletes.

import {
  type ActionItem,
  doneRate,
  formatMeetingDate,
  type Locale,
  type Meeting,
  needsAttention,
} from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import {
  Badge,
  buttonClass,
  chevronNudge,
  cn,
  Heading,
  Icon,
  Input,
  MeetingCover,
  Panel,
} from '@evidra/ui';
import { Link } from '@tanstack/react-router';
import { memo, useDeferredValue, useState } from 'react';
import { matchesMeeting } from '../dialogs/search';
import { commonMessages } from '../messages/common';
import { homeMessages } from '../messages/home';
import { useUiActions } from '../shell/ui-state';
import { RowMenu } from './row-menu';

/** meetings shown before "view all": Home is a glance, the Meetings screen is the archive */
const SHOWN = 8;

export function MeetingsTable({
  meetings,
  actionItems,
  className,
}: {
  meetings: Meeting[];
  actionItems: ActionItem[];
  className?: string;
}) {
  const t = useMessages(homeMessages).table;
  const common = useMessages(commonMessages);
  const locale = useLocale();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const matching = meetings.filter((m) => matchesMeeting(m, deferred, common.tag));
  const shown = matching.slice(0, SHOWN);

  return (
    <Panel className={cn('overflow-hidden', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-5 sm:px-6">
        <Heading level={2}>{t.title}</Heading>
        <Input
          type="search"
          aria-label={t.search}
          placeholder={t.search}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full sm:w-72"
        />
      </div>
      {shown.length ? (
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-secondary">
            <tr className="border-b border-line">
              <th scope="col" className="px-5 py-3 font-medium sm:px-6">
                {t.name}
              </th>
              <th
                scope="col"
                className="hidden whitespace-nowrap px-3 py-3 font-medium md:table-cell"
              >
                {t.successRate}
              </th>
              <th scope="col" className="hidden px-3 py-3 font-medium sm:table-cell">
                {t.created}
              </th>
              <th scope="col" className="px-3 py-3 font-medium">
                {t.status}
              </th>
              <th scope="col" className="w-16 pr-3">
                <span className="sr-only">{t.actionsColumn}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((m) => (
              <MeetingRow
                key={m.id}
                meeting={m}
                items={actionItems.filter((a) => a.meetingId === m.id)}
                locale={locale}
              />
            ))}
          </tbody>
        </table>
      ) : (
        <p className="px-6 py-10 text-center text-sm text-secondary">{t.none}</p>
      )}
      {matching.length > SHOWN && (
        <div className="border-t border-line p-2">
          <Link
            to="/meetings"
            search={{ q: deferred }}
            className={cn(buttonClass(), 'group w-full justify-center')}
          >
            {t.viewAll(matching.length)}
            <Icon name="arrow" className={chevronNudge} />
          </Link>
        </div>
      )}
    </Panel>
  );
}

const MeetingRow = memo(function MeetingRow({
  meeting,
  items,
  locale,
}: {
  meeting: Meeting;
  items: ActionItem[];
  locale: Locale;
}) {
  const t = useMessages(homeMessages).table;
  const { openDialog } = useUiActions();
  const rate = doneRate(items);
  const attention = needsAttention(items) > 0;
  return (
    <tr className="transition-colors duration-150 hover:bg-subtle/60 motion-reduce:transition-none">
      {/* the title is the link text, one level deeper than the rule looks */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <th scope="row" className="w-full max-w-0 px-5 py-3 text-left font-normal sm:px-6">
        <Link
          to="/meetings/$meetingId"
          params={{ meetingId: meeting.id }}
          className="-m-1 flex min-w-0 items-center gap-3 rounded-md p-1 outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <span
            aria-hidden="true"
            className="relative block h-9 w-9 shrink-0 overflow-hidden rounded-md border border-line"
          >
            <MeetingCover seed={meeting.id} cover={meeting.cover} />
          </span>
          <span className="min-w-0 truncate font-medium text-ink">{meeting.title}</span>
        </Link>
      </th>
      <td className="hidden px-3 py-3 tabular-nums md:table-cell">
        {rate === null ? (
          <span className="text-secondary">—</span>
        ) : (
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="h-1.5 w-16 overflow-hidden rounded-full bg-wave">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${rate}%` }} />
            </span>
            {rate}%
          </span>
        )}
      </td>
      <td className="hidden whitespace-nowrap px-3 py-3 text-secondary sm:table-cell">
        {formatMeetingDate(meeting.startedAt, locale)}
      </td>
      <td className="whitespace-nowrap px-3 py-3">
        <Badge tone={attention ? 'warning' : 'success'}>{attention ? t.needsOwner : t.ready}</Badge>
      </td>
      <td className="pr-3 text-right">
        <RowMenu
          label={t.actions(meeting.title)}
          items={[
            {
              label: t.delete,
              icon: 'trash',
              danger: true,
              onSelect: () =>
                openDialog({ id: 'delete-meeting', meetingId: meeting.id, title: meeting.title }),
            },
          ]}
        />
      </td>
    </tr>
  );
});
