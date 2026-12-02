import type { IntegrationId } from '@evidra/core';
import { Button, Heading, Panel } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute } from '@tanstack/react-router';
import { queries, useSetConnected } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useUiActions } from '../shell/ui-state';

const INTEGRATIONS: { id: IntegrationId; name: string }[] = [
  { id: 'google-calendar', name: 'Google Calendar' },
  { id: 'slack', name: 'Slack' },
  { id: 'notion', name: 'Notion' },
  { id: 'jira', name: 'Jira' },
  { id: 'zoom', name: 'Zoom' },
  { id: 'microsoft-teams', name: 'Microsoft Teams' },
];

export const integrationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/integrations',
  loader: ({ context: { queryClient, services } }) =>
    queryClient.ensureQueryData(queries.connections(services)),
  component: IntegrationsScreen,
});

function IntegrationsScreen() {
  const services = useServices();
  const { openDialog, notify } = useUiActions();
  const { data: connections } = useSuspenseQuery(queries.connections(services));
  const setConnected = useSetConnected();

  return (
    <>
      <PageTitle
        text="Integrations"
        description="Connect only the tools you need. Review permissions before enabling."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        {INTEGRATIONS.map(({ id, name }) => {
          const connected = connections.includes(id);
          return (
            <Panel key={id} className="p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-subtle font-semibold">
                  {name[0]}
                </span>
                <Heading level={3}>{name}</Heading>
              </div>
              <p className="my-4 text-sm leading-6 text-secondary">
                {id === 'google-calendar'
                  ? 'Read upcoming event titles and meeting links.'
                  : `Share selected meeting artifacts with ${name}. External action.`}
              </p>
              <Button
                variant="secondary"
                onClick={() =>
                  connected
                    ? setConnected.mutate(
                        { id, connected: false },
                        { onSuccess: () => notify(`${name} disconnected`) },
                      )
                    : openDialog({
                        id: 'permission',
                        action: { kind: 'connect', integration: id, name },
                      })
                }
              >
                {connected ? 'Connected · Disconnect' : 'Review permissions'}
              </Button>
            </Panel>
          );
        })}
      </div>
    </>
  );
}
