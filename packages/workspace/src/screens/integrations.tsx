// Integrations: where an automation sends its output. Each destination will be
// reached through an MCP server the user connects; none is connected yet, so
// there is no connect button. The one live fact shown is whether the user's
// own workflow (Automations) already uses a destination.

import { DESTINATIONS, INTEGRATION_NAMES } from '@evidra/core';
import { Badge, buttonClass, chevronNudge, cn, Heading, Icon, Panel } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link } from '@tanstack/react-router';
import { queries } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';

export const integrationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/integrations',
  loader: ({ context: { queryClient, services } }) =>
    queryClient.ensureQueryData(queries.automation(services)),
  component: IntegrationsScreen,
});

function IntegrationsScreen() {
  const services = useServices();
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const used = new Set(automation.afterConfirm.filter((s) => s.enabled).map((s) => s.destination));

  return (
    <>
      <PageTitle
        text="Integrations"
        description="Where your automations send tasks and summaries. Each connects through an MCP server; none is connected yet."
      />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DESTINATIONS.map((d) => (
          <li key={d.id}>
            <Panel className="flex h-full flex-col p-5">
              <div className="flex items-center gap-3">
                {/* no brand logos: the name's initial on a neutral tile */}
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-subtle text-sm font-semibold text-secondary"
                >
                  {INTEGRATION_NAMES[d.id].charAt(0)}
                </span>
                <Heading level={3} className="flex-1">
                  {INTEGRATION_NAMES[d.id]}
                </Heading>
                <Badge>Not yet</Badge>
              </div>
              <p className="mt-3 flex-1 text-sm leading-6 text-secondary">{d.does}.</p>
              <p className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-xs text-secondary">
                <Icon name="workflow" className="h-4 w-4" />
                {used.has(d.id) ? 'In your workflow' : 'Not in your workflow'}
              </p>
            </Panel>
          </li>
        ))}
      </ul>
      <Panel className="mt-5 flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          <Heading level={3}>Choose what each one does</Heading>
          <p className="mt-1 text-sm leading-6 text-secondary">
            The steps after you confirm a meeting’s action items are set up in Automations.
          </p>
        </div>
        <Link to="/automations" className={cn(buttonClass('secondary'), 'group')}>
          Open automations
          <Icon name="arrow" className={chevronNudge} />
        </Link>
      </Panel>
    </>
  );
}
