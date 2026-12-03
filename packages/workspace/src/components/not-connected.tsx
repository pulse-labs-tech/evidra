// A page whose feature has nothing real behind it yet (real data only): says so
// plainly instead of simulating it.

import { buttonClass, Heading, Icon, Panel } from '@evidra/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { PageTitle } from '../shell/page-title';

export function NotConnected({
  title,
  description,
  heading,
  children,
}: {
  title: string;
  description: string;
  heading: string;
  children: ReactNode;
}) {
  return (
    <>
      <PageTitle text={title} description={description} />
      <Panel className="max-w-2xl p-6">
        <div className="flex items-center gap-2">
          <Icon name="shield" className="text-secondary" />
          <Heading>{heading}</Heading>
        </div>
        <div className="mt-3 space-y-3 text-sm leading-6 text-secondary">{children}</div>
        <Link to="/meetings" className={`${buttonClass('secondary')} mt-5`}>
          Go to meetings
        </Link>
      </Panel>
    </>
  );
}
