// Automations: the post-meeting workflow, its skills, and execution history
// with a retry for the one failed external step.

import { Badge, Button, Heading, Icon, Panel, Switch, Tabs } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, stripSearchParams } from '@tanstack/react-router';
import { z } from 'zod';
import { NotConnected } from '../components/not-connected';
import { queries, useLogActivity, useUpdateAutomation } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useUiActions } from '../shell/ui-state';

const TABS = { workflows: 'Workflows', skills: 'Skills', history: 'Execution history' } as const;
type Tab = keyof typeof TABS;
const STEPS = ['Transcribe', 'Generate summary', 'Extract action items', 'Sync to Jira'];

export const automationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/automations',
  validateSearch: z.object({
    tab: z.enum(['workflows', 'skills', 'history']).default('workflows').catch('workflows'),
  }),
  search: { middlewares: [stripSearchParams({ tab: 'workflows' })] },
  component: AutomationsPage,
});

function AutomationsPage() {
  return useServices().platform.demo ? (
    <AutomationsScreen />
  ) : (
    <NotConnected
      title="Automations"
      description="Keep the work moving without losing sight of the source."
      heading="Automations are not connected yet"
    >
      <p>
        The post-meeting workflow (summary, action items, syncing to your tools) needs the AI
        service and integrations, which this version does not have yet.
      </p>
      <p>
        What runs today: every meeting you record or upload is transcribed in Vietnamese on this
        device when it ends, with the time of every passage.
      </p>
    </NotConnected>
  );
}

function AutomationsScreen() {
  const services = useServices();
  const { tab } = automationsRoute.useSearch();
  const navigate = automationsRoute.useNavigate();
  const { openDialog, notify } = useUiActions();
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const updateAutomation = useUpdateAutomation();
  const logActivity = useLogActivity();
  const jiraFailed = automation.jiraSync === 'failed';

  const stepStatus = (i: number) => {
    const jira = i === STEPS.length - 1;
    if (tab === 'skills') return jira ? 'Tasks: write · External action' : 'Transcript: read';
    return jira && jiraFailed ? 'Failed · Credential expired' : 'Complete';
  };

  return (
    <>
      <PageTitle
        text="Automations"
        description="Keep the work moving without losing sight of the source."
      />
      <Tabs
        values={Object.values(TABS)}
        value={TABS[tab]}
        change={(label) =>
          navigate({
            search: {
              tab: (Object.keys(TABS) as Tab[]).find((k) => TABS[k] === label) ?? 'workflows',
            },
          })
        }
      />
      <Panel className="mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Heading>
              {tab === 'skills'
                ? 'Meeting intelligence skills'
                : tab === 'history'
                  ? 'Product strategy · Execution details'
                  : 'Post-meeting workflow'}
            </Heading>
            <p className="mt-2 text-sm text-secondary">Runs after each processed meeting</p>
          </div>
          {tab !== 'history' && (
            <span className="flex items-center gap-3">
              <span
                className={`text-sm font-medium ${automation.enabled ? 'text-success' : 'text-secondary'}`}
              >
                {automation.enabled ? 'Enabled' : 'Disabled'}
              </span>
              <Switch
                checked={automation.enabled}
                aria-label="Post-meeting workflow"
                onChange={(on) =>
                  on
                    ? openDialog({ id: 'permission', action: { kind: 'enable-workflow' } })
                    : updateAutomation.mutate({ enabled: false })
                }
              />
            </span>
          )}
        </div>
        <ol className="my-6 grid gap-3 lg:grid-cols-4">
          {STEPS.map((step, i) => {
            const failed = i === STEPS.length - 1 && jiraFailed;
            return (
              <li key={step} className="rounded-lg border border-line p-4">
                <Icon
                  name={failed ? 'warning' : 'check'}
                  className={failed ? 'text-warning' : 'text-success'}
                />
                <p className="mt-3 text-sm font-medium">{step}</p>
                <p className="mt-2 text-xs text-secondary">{stepStatus(i)}</p>
              </li>
            );
          })}
        </ol>
        {jiraFailed ? (
          <div className="rounded-lg border border-line bg-warning-subtle p-4">
            <p className="flex items-center gap-2 text-sm font-medium text-warning">
              <Icon name="warning" />
              Jira credential expired
            </p>
            <p className="my-3 text-sm leading-6">
              Transcript, summary, and local tasks remain available. Retry does not rerun
              transcription.
            </p>
            <Button
              variant="secondary"
              onClick={() => openDialog({ id: 'permission', action: { kind: 'reconnect-jira' } })}
            >
              Reconnect & retry Jira sync
            </Button>
          </div>
        ) : (
          <Badge tone="success" icon="check">
            Jira sync completed
          </Badge>
        )}
        <Button
          className="mt-5"
          variant="secondary"
          onClick={() => {
            logActivity.mutate({
              meetingId: null,
              message: 'Workflow tested with sample transcript',
            });
            notify(`Workflow test completed at ${new Date().toLocaleTimeString()}`);
          }}
        >
          Test with sample data
        </Button>
      </Panel>
    </>
  );
}
