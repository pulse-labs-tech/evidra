// Meetings: search and view (picture grid or list), kept in the URL so they
// survive reloads and can be shared.

import { formatMeetingDate } from '@evidra/core';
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

const VIEWS = [
  { value: 'grid', label: 'Grid', icon: 'grid' },
  { value: 'list', label: 'List', icon: 'list' },
] as const;

function MeetingsScreen() {
  const services = useServices();
  const { q, view } = meetingsRoute.useSearch();
  const navigate = meetingsRoute.useNavigate();
  const { openDialog } = useUiActions();
  const query = useDeferredValue(q);
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const results = meetings.filter((m) => matchesMeeting(m, query));
  const setSearch = (next: { q?: string; view?: z.infer<typeof ViewSchema> }) =>
    navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });

  return (
    <>
      <PageTitle
        text="Meetings"
        description="Browse conversations and return to the evidence behind every decision."
      />
      {!meetings.length && (
        <EmptyMeetings title="No meetings yet" className="mt-5">
          <p className="mt-2 text-sm text-secondary">
            Record a meeting or upload a recording; it is transcribed on this device.
          </p>
          <Button
            variant="primary"
            icon="plus"
            className="mt-5"
            onClick={() => openDialog({ id: 'new-meeting' })}
          >
            New meeting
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
            aria-label="Search meetings"
            placeholder="Search by title, participant, or project"
            className="w-full pl-9"
            value={q}
            onChange={(e) => setSearch({ q: e.target.value })}
          />
        </div>
        {q && (
          <Button onClick={() => setSearch({ q: '' })} aria-label="Clear search" icon="close" />
        )}
        <div className="ml-auto shrink-0">
          <Segmented
            label="View"
            labelClass="sr-only"
            options={[...VIEWS]}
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
                <MeetingCover seed={m.id} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{m.title}</span>
                <span className="mt-1.5 block truncate text-sm font-normal text-secondary">
                  {formatMeetingDate(m.startedAt)} · {m.durationMinutes} min ·{' '}
                  {m.participants.length ? `${m.participants.length} participants` : m.tag}
                </span>
              </span>
              <Icon name="chevron" className={chevronNudge} />
            </Link>
          ))}
        </div>
      )}
      {!results.length && meetings.length > 0 && (
        <p className="p-10 text-center text-sm text-secondary">
          No meetings match this search. Try another title or participant.
        </p>
      )}
    </>
  );
}
