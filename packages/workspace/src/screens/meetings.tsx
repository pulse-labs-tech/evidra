// Meetings: filter tabs and search, both kept in the URL so they survive
// reloads and can be shared.

import { formatMeetingDate } from '@evidra/core';
import {
  Badge,
  Button,
  cardLink,
  chevronNudge,
  cn,
  Heading,
  Icon,
  Input,
  Panel,
  Tabs,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, stripSearchParams, Link } from '@tanstack/react-router';
import { useDeferredValue } from 'react';
import { z } from 'zod';
import { UpcomingMeeting } from '../components/upcoming-meeting';
import { queries } from '../data/queries';
import { matchesMeeting } from '../dialogs/search';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useUiActions } from '../shell/ui-state';

const FILTERS = { recent: 'Recent', upcoming: 'Upcoming', shared: 'Shared', archived: 'Archived' };
type Filter = keyof typeof FILTERS;
const FilterSchema = z.enum(['recent', 'upcoming', 'shared', 'archived']);

export const meetingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/meetings',
  validateSearch: z.object({
    filter: FilterSchema.default('recent').catch('recent'),
    q: z.string().default('').catch(''),
  }),
  search: { middlewares: [stripSearchParams({ filter: 'recent', q: '' })] },
  loader: ({ context: { queryClient, services } }) =>
    queryClient.ensureQueryData(queries.meetings(services)),
  component: MeetingsScreen,
});

function MeetingsScreen() {
  const services = useServices();
  const { demo } = services.platform;
  const { filter: requested, q } = meetingsRoute.useSearch();
  // with real data there is no calendar (upcoming), sharing or archive yet: one list
  const filter: Filter = demo ? requested : 'recent';
  const navigate = meetingsRoute.useNavigate();
  const { openDialog } = useUiActions();
  const query = useDeferredValue(q);
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const results = meetings
    .filter((m) => matchesMeeting(m, query))
    .filter((m) => filter !== 'shared' || m.shared);
  const setSearch = (next: { filter?: Filter; q?: string }) =>
    navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });

  return (
    <>
      <PageTitle
        text="Meetings"
        description="Browse conversations and return to the evidence behind every decision."
      />
      {demo && (
        <Tabs
          values={Object.values(FILTERS)}
          value={FILTERS[filter]}
          change={(label) =>
            setSearch({
              filter: (Object.keys(FILTERS) as Filter[]).find((k) => FILTERS[k] === label),
            })
          }
        />
      )}
      {!meetings.length && (
        <Panel className="mt-5 p-10 text-center">
          <Icon name="file" className="mx-auto mb-4 text-secondary" />
          <Heading>No meetings yet</Heading>
          <p className="mt-2 text-sm text-secondary">
            Record a meeting or upload a recording; it is transcribed on this device.
          </p>
          <Button
            variant="primary"
            icon="plus"
            className="mt-4"
            onClick={() => openDialog({ id: 'new-meeting' })}
          >
            New meeting
          </Button>
        </Panel>
      )}
      <div className={cn('mb-5 mt-5 flex items-center gap-3', !meetings.length && 'hidden')}>
        <Icon name="search" className="text-secondary" />
        <Input
          aria-label="Search meetings"
          placeholder="Search by title, participant, or project"
          className="w-full max-w-lg"
          value={q}
          onChange={(e) => setSearch({ q: e.target.value })}
        />
        {q && (
          <Button onClick={() => setSearch({ q: '' })} aria-label="Clear search" icon="close" />
        )}
      </div>
      {filter === 'upcoming' ? (
        <UpcomingMeeting />
      ) : filter === 'archived' ? (
        <Panel className="p-10 text-center">
          <Icon name="file" className="mx-auto mb-4 text-secondary" />
          <Heading>No archived meetings</Heading>
          <p className="mt-2 text-sm text-secondary">Active meetings remain in Recent.</p>
          <Button
            onClick={() => setSearch({ filter: 'recent' })}
            className="mt-4"
            variant="secondary"
          >
            View recent meetings
          </Button>
        </Panel>
      ) : (
        <div className="space-y-3">
          {results.map((m) => (
            <Link
              key={m.id}
              to="/meetings/$meetingId"
              params={{ meetingId: m.id }}
              className={cn(cardLink, 'group flex min-h-24 items-center gap-4 p-5 text-sm')}
            >
              <span className="rounded-lg border border-line p-2.5 text-secondary transition-colors duration-150 group-hover:border-line-strong group-hover:text-ink">
                <Icon name="file" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{m.title}</span>
                <span className="mt-2 block text-sm font-normal text-secondary">
                  {formatMeetingDate(m.startedAt)} · {m.durationMinutes} min ·{' '}
                  {m.participants.length ? `${m.participants.length} participants` : m.tag}
                </span>
              </span>
              <Badge tone="success" icon="check">
                Ready
              </Badge>
              <Icon name="chevron" className={chevronNudge} />
            </Link>
          ))}
          {!results.length && meetings.length > 0 && (
            <p className="p-10 text-center text-sm text-secondary">
              No meetings match this search. Try another title or participant.
            </p>
          )}
        </div>
      )}
    </>
  );
}
