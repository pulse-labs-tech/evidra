// Not-found and error screens rendered inside the shell.

import { Button, buttonClass, Heading, Icon, Panel } from '@evidra/ui';
import { Link, type ErrorComponentProps } from '@tanstack/react-router';

export function NotFound() {
  return (
    <Panel className="mx-auto max-w-lg p-10 text-center">
      <Icon name="search" className="mx-auto mb-4 text-secondary" />
      <Heading>Nothing here</Heading>
      <p className="mt-2 text-sm text-secondary">
        This meeting or page doesn’t exist, or it was removed.
      </p>
      <Link to="/meetings" className={`${buttonClass('secondary')} mt-5`}>
        Browse meetings
      </Link>
    </Panel>
  );
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  return (
    <Panel className="mx-auto max-w-lg p-10 text-center">
      <Icon name="warning" className="mx-auto mb-4 text-warning" />
      <Heading>Something went wrong</Heading>
      <p className="mt-2 text-sm text-secondary">
        {error instanceof Error ? error.message : 'Unexpected error.'} Your data is safe.
      </p>
      <Button variant="secondary" className="mt-5" onClick={reset}>
        Try again
      </Button>
    </Panel>
  );
}
