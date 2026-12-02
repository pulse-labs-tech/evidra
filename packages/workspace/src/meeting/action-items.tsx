// Action items with owner, due date and completion; each cites its source.

import { WORKSPACE_MEMBERS, type Segment } from '@evidra/core';
import { cn, field, Input, Select } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { queries, useUpdateActionItem } from '../data/queries';
import { useServices } from '../services';
import { Citation } from './citation';

const UNASSIGNED = 'Unassigned';

export function ActionItems({
  meetingId,
  segments,
  onCite,
}: {
  meetingId: string;
  segments: Segment[];
  onCite: (seconds: number) => void;
}) {
  const services = useServices();
  const { data: items } = useSuspenseQuery(queries.actionItems(services, meetingId));
  const update = useUpdateActionItem();

  if (!items.length) {
    return <p className="py-8 text-sm text-secondary">No action items in this meeting.</p>;
  }

  return (
    <ul className="divide-y divide-line">
      {items.map((t) => (
        <li key={t.id} className="py-5">
          <div className="flex items-center gap-3">
            <label className="flex min-h-11 min-w-11 items-center justify-center">
              <input
                aria-label={`Complete ${t.title}`}
                type="checkbox"
                checked={t.done}
                onChange={() => update.mutate({ id: t.id, patch: { done: !t.done } })}
                className="h-5 w-5"
              />
            </label>
            <span
              className={cn('flex-1 text-sm font-medium', t.done && 'text-secondary line-through')}
            >
              {t.title}
            </span>
            <Citation seconds={t.sourceSeconds} segments={segments} onOpen={onCite} />
          </div>
          <div className="ml-14 mt-2 flex flex-wrap gap-3">
            <label className="flex items-center gap-2 text-sm text-secondary">
              Owner
              <Select
                aria-label={`Owner of ${t.title}`}
                className={cn(field, !t.owner && 'border-warning text-warning')}
                value={t.owner ?? UNASSIGNED}
                onChange={(e) =>
                  update.mutate({
                    id: t.id,
                    patch: { owner: e.target.value === UNASSIGNED ? null : e.target.value },
                  })
                }
              >
                {[UNASSIGNED, ...WORKSPACE_MEMBERS].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </Select>
            </label>
            <label className="flex items-center gap-2 text-sm text-secondary">
              Due
              <Input
                aria-label={`Due date for ${t.title}`}
                type="date"
                value={t.due ?? ''}
                onChange={(e) =>
                  update.mutate({ id: t.id, patch: { due: e.target.value || null } })
                }
              />
            </label>
          </div>
        </li>
      ))}
    </ul>
  );
}
