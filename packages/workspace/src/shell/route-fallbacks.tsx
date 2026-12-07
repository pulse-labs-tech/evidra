// Not-found and error screens rendered inside the shell.

import { useMessages } from '@evidra/i18n';
import { Button, buttonClass, Heading, Icon, Panel } from '@evidra/ui';
import { Link, type ErrorComponentProps } from '@tanstack/react-router';
import { useErrorText } from './error-text';
import { shellMessages } from '../messages/shell';

export function NotFound() {
  const m = useMessages(shellMessages).notFound;
  return (
    <Panel className="mx-auto max-w-lg p-10 text-center">
      <Icon name="search" className="mx-auto mb-4 text-secondary" />
      <Heading>{m.title}</Heading>
      <p className="mt-2 text-sm text-secondary">{m.body}</p>
      <Link to="/meetings" className={`${buttonClass('secondary')} mt-5`}>
        {m.browse}
      </Link>
    </Panel>
  );
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const m = useMessages(shellMessages).error;
  const errorText = useErrorText();
  return (
    <Panel className="mx-auto max-w-lg p-10 text-center">
      <Icon name="warning" className="mx-auto mb-4 text-warning" />
      <Heading>{m.title}</Heading>
      <p className="mt-2 text-sm text-secondary">
        {m.body(error instanceof Error ? errorText(error) : m.unexpected)}
      </p>
      <Button variant="secondary" className="mt-5" onClick={reset}>
        {m.tryAgain}
      </Button>
    </Panel>
  );
}
