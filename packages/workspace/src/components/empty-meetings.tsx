// The empty state of a meeting list: three cover tiles stacked like a hand of
// cards, as decoration only (they stand for no meeting), then what to do.

import { Heading, MeetingCover, Panel } from '@evidra/ui';
import type { ReactNode } from 'react';

const TILES = [
  { seed: 'empty-1', tilt: '-rotate-6 translate-y-2' },
  { seed: 'empty-2', tilt: 'z-10 -translate-y-1 scale-110' },
  { seed: 'empty-3', tilt: 'rotate-6 translate-y-2' },
];

export function EmptyMeetings({
  title,
  children,
  className = '',
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Panel className={`px-6 py-12 text-center ${className}`}>
      <div aria-hidden="true" className="mx-auto mb-8 flex w-fit items-center -space-x-5">
        {TILES.map((t) => (
          <span
            key={t.seed}
            className={`relative block h-20 w-24 overflow-hidden rounded-xl border-2 border-surface shadow-menu ${t.tilt}`}
          >
            <MeetingCover seed={t.seed} />
          </span>
        ))}
      </div>
      <Heading>{title}</Heading>
      {children}
    </Panel>
  );
}
