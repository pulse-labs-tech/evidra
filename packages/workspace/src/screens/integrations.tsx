// Integrations: where an automation sends its output. Each destination will be
// reached through an MCP server the user connects; none is connected yet, so
// there is no connect button. The one live fact shown is whether the user's
// own workflow (Automations) already uses a destination.

import { DESTINATION_IDS, INTEGRATION_NAMES, type IntegrationId } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Badge, buttonClass, chevronNudge, cn, type Glyph, Heading, Icon, Panel } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link } from '@tanstack/react-router';
import { queries } from '../data/queries';
import { automationMessages } from '../messages/automations';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';

/** Each destination's mark in the icon kit; email is the envelope, not a brand. */
const LOGOS: Partial<Record<IntegrationId, Glyph>> = {
  jira: 'jira',
  linear: 'linear',
  notion: 'notion',
  slack: 'slack',
  telegram: 'telegram',
  email: 'mail',
};

export const integrationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/integrations',
  loader: ({ context: { queryClient, services } }) =>
    queryClient.ensureQueryData(queries.automation(services)),
  component: IntegrationsScreen,
});

function IntegrationsScreen() {
  const t = useMessages(automationMessages).integrations;
  const services = useServices();
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const used = new Set(automation.afterConfirm.filter((s) => s.enabled).map((s) => s.destination));

  return (
    <>
      <PageTitle text={t.title} description={t.description} />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {DESTINATION_IDS.map((id) => (
          <li key={id}>
            <Panel className="flex h-full flex-col p-5">
              <div className="flex items-center gap-3">
                {/* the maker's mark in its own colours; the tile stays neutral */}
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line bg-subtle text-ink">
                  <Icon name={LOGOS[id] ?? 'integrations'} weight="fill" />
                </span>
                <Heading level={3} className="flex-1">
                  {INTEGRATION_NAMES[id]}
                </Heading>
                <Badge>{t.notYet}</Badge>
              </div>
              <p className="mt-3 flex-1 text-sm leading-6 text-secondary">
                {t.does[id as keyof typeof t.does]}.
              </p>
              <p className="mt-4 flex items-center gap-2 border-t border-line pt-3 text-xs text-secondary">
                <Icon name="workflow" className="h-4 w-4" />
                {used.has(id) ? t.used : t.unused}
              </p>
            </Panel>
          </li>
        ))}
      </ul>
      <Panel className="mt-5 flex flex-wrap items-center gap-4 p-5">
        <div className="min-w-0 flex-1">
          <Heading level={3}>{t.choose}</Heading>
          <p className="mt-1 text-sm leading-6 text-secondary">{t.chooseBody}</p>
        </div>
        <Link to="/automations" className={cn(buttonClass('secondary'), 'group')}>
          {t.open}
          <Icon name="arrow" className={chevronNudge} />
        </Link>
      </Panel>
    </>
  );
}
