// Meetings: search and view (picture grid or list), kept in the URL so they
// survive reloads and can be shared.

import { formatMeetingDate } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import {
  Button,
  cardLink,
  chevronNudge,
  cn,
  Icon,
  Input,
  MeetingCover,
  Segmented,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, stripSearchParams, Link } from '@tanstack/react-router';
import { useDeferredValue } from 'react';
import { z } from 'zod';
import { EmptyMeetings } from '../components/empty-meetings';
import { queries } from '../data/queries';
import { matchesMeeting } from '../dialogs/search';
import { MeetingCard } from '../meeting/meeting-card';
import { commonMessages } from '../messages/common';
import { meetingsMessages } from '../messages/meetings';
import { shellMessages } from '../messages/shell';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useUiActions } from '../shell/ui-state';

const ViewSchema = z.enum(['grid', 'list']);

export const meetingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/meetings',
  validateSearch: z.object({
    q: z.string().default('').catch(''),
    view: ViewSchema.default('grid').catch('grid'),
  }),
  search: { middlewares: [stripSearchParams({ q: '', view: 'grid' })] },
  loader: ({ context: { queryClient, services } }) =>
    queryClient.ensureQueryData(queries.meetings(services)),
  component: MeetingsScreen,
});

function MeetingsScreen() {
  const t = useMessages(meetingsMessages);
  const common = useMessages(commonMessages);
  const shell = useMessages(shellMessages);
  const locale = useLocale();
  const views = [
    { value: 'grid', label: t.grid, icon: 'grid' },
    { value: 'list', label: t.list, icon: 'list' },
  ] as const;
  const services = useServices();
  const { openDialog } = useUiActions();
  const { q, view } = meetingsRoute.useSearch();
  const navigate = meetingsRoute.useNavigate();
  const query = useDeferredValue(q);
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const results = meetings.filter((m) => matchesMeeting(m, query, common.tag));
  const setSearch = (next: { q?: string; view?: z.infer<typeof ViewSchema> }) =>
    navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });

  return (
    <>
      <PageTitle text={t.title} description={t.description} />
      {!meetings.length && (
        <EmptyMeetings title={t.empty.title} className="mt-5">
          <p className="mt-2 text-sm text-secondary">{t.empty.body}</p>
          <Button
            variant="primary"
            icon="plus"
            className="mt-5"
            onClick={() => openDialog({ id: 'new-meeting' })}
          >
            {shell.newMeeting}
          </Button>
        </EmptyMeetings>
      )}
      <div className={cn('mb-6 mt-5 flex items-center gap-3', !meetings.length && 'hidden')}>
        <div className="relative w-full max-w-lg">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-secondary"
          />
          <Input
            aria-label={t.searchLabel}
            placeholder={t.searchPlaceholder}
            className="w-full pl-9"
            value={q}
            onChange={(e) => setSearch({ q: e.target.value })}
          />
        </div>
        {q && (
          <Button onClick={() => setSearch({ q: '' })} aria-label={t.clearSearch} icon="close" />
        )}
        <div className="ml-auto shrink-0">
          <Segmented
            label={t.view}
            labelClass="sr-only"
            options={[...views]}
            value={view}
            onChange={(v) => setSearch({ view: ViewSchema.parse(v) })}
          />
        </div>
      </div>
      {view === 'grid' ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3 2xl:grid-cols-4">
          {results.map((m) => (
            <MeetingCard key={m.id} meeting={m} />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((m) => (
            <Link
              key={m.id}
              to="/meetings/$meetingId"
              params={{ meetingId: m.id }}
              className={cn(cardLink, 'group flex min-h-24 items-center gap-4 p-4 text-sm')}
            >
              <span className="block h-14 w-[4.5rem] shrink-0 overflow-hidden rounded-xl border border-line">
                <MeetingCover seed={m.id} cover={m.cover} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{m.title}</span>
                <span className="mt-1.5 block truncate text-sm font-normal text-secondary">
                  {formatMeetingDate(m.startedAt, locale)} · {t.minutes(m.durationMinutes)} ·{' '}
                  {m.participants.length
                    ? common.participants(m.participants.length)
                    : common.tag(m.tag)}
                </span>
              </span>
              <Icon name="chevron" className={chevronNudge} />
            </Link>
          ))}
        </div>
      )}
      {!results.length && meetings.length > 0 && (
        <p className="p-10 text-center text-sm text-secondary">{t.noMatch}</p>
      )}
    </>
  );
}
