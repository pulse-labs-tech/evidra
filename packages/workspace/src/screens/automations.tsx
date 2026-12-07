// Automations: the post-meeting workflow. Transcription runs on the desktop
// app today; the AI steps (summary, action items) and every integration are not
// connected, so nothing after transcription runs yet. What the user can do now
// is set up the steps that follow "Confirm action items": they are saved and
// will run once AI and integrations are connected. Nothing here pretends to run.

import {
  describeStep,
  destinationFor,
  INTEGRATION_NAMES,
  moveStep,
  WORKFLOW_ACTIONS,
  type WorkflowAction,
  WorkflowActionSchema,
  type WorkflowStep,
} from '@evidra/core';
import {
  Badge,
  Button,
  buttonClass,
  chevronNudge,
  cn,
  field,
  type Glyph,
  Heading,
  Icon,
  Panel,
  Select,
  Switch,
  Tabs,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, Link, stripSearchParams } from '@tanstack/react-router';
import { z } from 'zod';
import { queries, useUpdateAutomation } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';

const TABS = { workflow: 'Workflow setup', history: 'Execution history' } as const;
type AutomationTab = keyof typeof TABS;
const tabFromLabel = (label: string) =>
  (Object.keys(TABS) as AutomationTab[]).find((k) => TABS[k] === label) ?? 'workflow';

/** The schema's cap on steps after confirmation. */
const MAX_STEPS = 20;

export const automationsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/automations',
  validateSearch: z.object({
    tab: z.enum(['workflow', 'history']).default('workflow').catch('workflow'),
  }),
  search: { middlewares: [stripSearchParams({ tab: 'workflow' })] },
  loader: ({ context: { queryClient, services } }) =>
    queryClient.ensureQueryData(queries.automation(services)),
  component: AutomationsScreen,
});

function AutomationsScreen() {
  const { tab } = automationsRoute.useSearch();
  const navigate = automationsRoute.useNavigate();
  return (
    <>
      <PageTitle
        text="Automations"
        description="What happens after a meeting. Set up the steps now; the ones after transcription run once AI and integrations are connected."
      />
      <Tabs
        values={Object.values(TABS)}
        value={TABS[tab]}
        change={(label) => void navigate({ search: { tab: tabFromLabel(label) } })}
      />
      <div role="tabpanel" aria-label={TABS[tab]} className="pt-6">
        {tab === 'workflow' ? <WorkflowSetup /> : <ExecutionHistory />}
      </div>
    </>
  );
}

/** A fixed stage of the flow, before the steps the user sets up. */
function Stage({
  icon,
  title,
  detail,
  status,
  live,
}: {
  icon: Glyph;
  title: string;
  detail: string;
  status: string;
  live: boolean;
}) {
  return (
    <li className="relative flex gap-4 pb-6 before:absolute before:bottom-0 before:left-5 before:top-11 before:w-px before:bg-line">
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border',
          live
            ? 'border-line bg-surface text-ink'
            : 'border-dashed border-line-strong text-secondary',
        )}
      >
        <Icon name={icon} />
      </span>
      <div className="min-w-0 flex-1 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className={cn('text-sm font-medium', !live && 'text-secondary')}>{title}</p>
          <Badge tone={live ? 'success' : 'neutral'}>{status}</Badge>
        </div>
        <p className="mt-1 text-sm leading-6 text-secondary">{detail}</p>
      </div>
    </li>
  );
}

function WorkflowSetup() {
  const services = useServices();
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const update = useUpdateAutomation();
  const steps = automation.afterConfirm;
  const onDevice = Boolean(services.platform.recorder);
  const save = (afterConfirm: WorkflowStep[]) => update.mutate({ afterConfirm });
  const change = (index: number, patch: Partial<WorkflowStep>) =>
    save(steps.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Panel className="p-6">
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <Heading className="flex-1">After every meeting</Heading>
          <Badge>Not yet running</Badge>
        </div>
        <ol>
          <Stage
            icon="meeting"
            title="The meeting ends"
            detail="You end a recording, or an uploaded file is read."
            status={onDevice ? 'On this device' : 'Desktop app'}
            live={onDevice}
          />
          <Stage
            icon="file"
            title="Transcribe"
            detail="A Vietnamese transcript is made on this computer by PhoWhisper. Nothing is uploaded."
            status={onDevice ? 'On this device' : 'Desktop app'}
            live={onDevice}
          />
          <Stage
            icon="summary"
            title="Write the summary and find the action items"
            detail="Needs the AI model, which is not connected yet."
            status="Not yet"
            live={false}
          />
          <Stage
            icon="check"
            title="You confirm the action items"
            detail="You review what was found, edit it and confirm. Nothing below happens without this."
            status="Not yet"
            live={false}
          />
        </ol>

        <div className="border-t border-line pt-5 sm:ml-14">
          <Heading level={3}>Then</Heading>
          <p className="mt-1 text-sm leading-6 text-secondary">
            Your steps, in order. They are saved now and run once the AI model and these
            integrations are connected.
          </p>
          {steps.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-line-strong p-4 text-sm text-secondary">
              No steps. After you confirm the action items, nothing else happens.
            </p>
          ) : (
            <ol className="mt-4 space-y-3">
              {steps.map((step, i) => (
                <StepRow
                  key={step.id}
                  step={step}
                  index={i}
                  count={steps.length}
                  onChange={(patch) => change(i, patch)}
                  onMove={(by) => save(moveStep(steps, i, by))}
                  onRemove={() => save(steps.filter((_, j) => j !== i))}
                />
              ))}
            </ol>
          )}
          <Button
            icon="plus"
            variant="secondary"
            className="mt-4"
            disabled={steps.length >= MAX_STEPS || update.isPending}
            onClick={() =>
              save([
                ...steps,
                {
                  id: crypto.randomUUID(),
                  action: 'send-summary',
                  destination: 'email',
                  enabled: true,
                },
              ])
            }
          >
            Add step
          </Button>
          {update.error && (
            <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-danger">
              <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" />
              {update.error.message}
            </p>
          )}
        </div>
      </Panel>

      <aside className="space-y-5">
        <Panel className="p-5">
          <Heading level={3}>How it will connect</Heading>
          <p className="mt-2 text-sm leading-6 text-secondary">
            Each destination is reached through an MCP server you connect, so Evidra never holds
            your Jira or Slack password. None is connected yet.
          </p>
          <Link
            to="/integrations"
            className={cn(buttonClass('secondary'), 'group mt-4 w-full justify-between')}
          >
            See integrations
            <Icon name="arrow" className={chevronNudge} />
          </Link>
        </Panel>
      </aside>
    </div>
  );
}

function StepRow({
  step,
  index,
  count,
  onChange,
  onMove,
  onRemove,
}: {
  step: WorkflowStep;
  index: number;
  count: number;
  onChange: (patch: Partial<WorkflowStep>) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}) {
  const label = describeStep(step);
  return (
    <li
      className={cn(
        'rounded-lg border border-line p-3 transition-colors duration-150',
        !step.enabled && 'bg-subtle/50',
      )}
    >
      {/* number + action, then "in/to" + destination: each pair wraps as one */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex min-w-56 flex-[3] items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-subtle font-mono text-xs tabular-nums text-secondary">
            {index + 1}
          </span>
          <Select
            aria-label={`Step ${index + 1}: action`}
            className={cn(field, 'min-w-0 flex-1')}
            value={step.action}
            onChange={(e) => {
              const action: WorkflowAction = WorkflowActionSchema.parse(e.target.value);
              onChange({ action, destination: destinationFor(action, step.destination) });
            }}
          >
            {(Object.keys(WORKFLOW_ACTIONS) as WorkflowAction[]).map((a) => (
              <option key={a} value={a}>
                {WORKFLOW_ACTIONS[a].label}
              </option>
            ))}
          </Select>
        </span>
        <span className="flex min-w-44 flex-[2] items-center gap-2">
          <span className="w-7 shrink-0 text-center text-sm text-secondary">
            {step.action === 'create-tasks' ? 'in' : 'to'}
          </span>
          <Select
            aria-label={`Step ${index + 1}: destination`}
            className={cn(field, 'min-w-0 flex-1')}
            value={step.destination}
            onChange={(e) =>
              onChange({
                destination:
                  WORKFLOW_ACTIONS[step.action].destinations.find((d) => d === e.target.value) ??
                  step.destination,
              })
            }
          >
            {WORKFLOW_ACTIONS[step.action].destinations.map((d) => (
              <option key={d} value={d}>
                {INTEGRATION_NAMES[d]}
              </option>
            ))}
          </Select>
        </span>
      </div>
      <div className="mt-2 flex items-center gap-1 sm:pl-9">
        <Switch
          checked={step.enabled}
          onChange={(enabled) => onChange({ enabled })}
          aria-label={`Include “${label}”`}
        />
        <span className="flex-1 text-xs text-secondary">
          {step.enabled ? 'Included' : 'Skipped'}
        </span>
        <Button
          icon="arrow"
          aria-label={`Move “${label}” up`}
          className="[&>svg]:-rotate-90"
          disabled={index === 0}
          onClick={() => onMove(-1)}
        />
        <Button
          icon="arrow"
          aria-label={`Move “${label}” down`}
          className="[&>svg]:rotate-90"
          disabled={index === count - 1}
          onClick={() => onMove(1)}
        />
        <Button icon="trash" aria-label={`Remove “${label}”`} onClick={onRemove} />
      </div>
    </li>
  );
}

function ExecutionHistory() {
  return (
    <Panel className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-secondary">
        <Icon name="workflow" />
      </span>
      <Heading level={3} className="mt-4">
        No workflow has run
      </Heading>
      <p className="mt-2 max-w-md text-sm leading-6 text-secondary">
        Runs appear here once the AI model and integrations are connected: each with its meeting,
        the steps it took and what each one sent. Transcripts made on this device are listed in
        Meetings.
      </p>
      <Link to="/meetings" className={cn(buttonClass('secondary'), 'group mt-5')}>
        Open meetings
        <Icon name="arrow" className={chevronNudge} />
      </Link>
    </Panel>
  );
}
