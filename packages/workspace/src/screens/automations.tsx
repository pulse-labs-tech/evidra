// Automations: the post-meeting workflow. Transcription runs on the desktop
// app today; the AI steps (summary, action items) and every integration are not
// connected, so nothing after transcription runs yet. What the user can do now
// is set up the steps that follow "Confirm action items": they are saved and
// will run once AI and integrations are connected. Nothing here pretends to run.

import {
  destinationFor,
  INTEGRATION_NAMES,
  moveStep,
  WORKFLOW_DESTINATIONS,
  type WorkflowAction,
  WorkflowActionSchema,
  type WorkflowStep,
} from '@evidra/core';
import { useMessages } from '@evidra/i18n';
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
import { automationMessages } from '../messages/automations';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { useErrorText } from '../shell/error-text';
import { PageTitle } from '../shell/page-title';

const TABS = ['workflow', 'history'] as const;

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
  const t = useMessages(automationMessages);
  const { tab } = automationsRoute.useSearch();
  const navigate = automationsRoute.useNavigate();
  return (
    <>
      <PageTitle text={t.title} description={t.description} />
      <Tabs
        label={t.tabsLabel}
        values={TABS}
        labels={t.tabs}
        value={tab}
        change={(next) =>
          void navigate({ search: { tab: next === 'history' ? 'history' : 'workflow' } })
        }
      />
      <div role="tabpanel" aria-label={t.tabs[tab]} className="pt-6">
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
  const t = useMessages(automationMessages);
  const errorText = useErrorText();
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
          <Heading className="flex-1">{t.afterEvery}</Heading>
          <Badge>{t.notRunning}</Badge>
        </div>
        <ol>
          <Stage
            icon="meeting"
            title={t.stages.ends.title}
            detail={t.stages.ends.detail}
            status={onDevice ? t.stages.onDevice : t.stages.desktopApp}
            live={onDevice}
          />
          <Stage
            icon="file"
            title={t.stages.transcribe.title}
            detail={t.stages.transcribe.detail}
            status={onDevice ? t.stages.onDevice : t.stages.desktopApp}
            live={onDevice}
          />
          <Stage
            icon="summary"
            title={t.stages.summary.title}
            detail={t.stages.summary.detail}
            status={t.stages.notYet}
            live={false}
          />
          <Stage
            icon="check"
            title={t.stages.confirm.title}
            detail={t.stages.confirm.detail}
            status={t.stages.notYet}
            live={false}
          />
        </ol>

        <div className="border-t border-line pt-5 sm:ml-14">
          <Heading level={3}>{t.after}</Heading>
          <p className="mt-1 text-sm leading-6 text-secondary">{t.afterBody}</p>
          {steps.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-line-strong p-4 text-sm text-secondary">
              {t.noSteps}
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
            {t.addStep}
          </Button>
          {update.error && (
            <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-danger">
              <Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0" />
              {errorText(update.error)}
            </p>
          )}
        </div>
      </Panel>

      <aside className="space-y-5">
        <Panel className="p-5">
          <Heading level={3}>{t.connect.title}</Heading>
          <p className="mt-2 text-sm leading-6 text-secondary">{t.connect.body}</p>
          <Link
            to="/integrations"
            className={cn(buttonClass('secondary'), 'group mt-4 w-full justify-between')}
          >
            {t.connect.see}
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
  const t = useMessages(automationMessages);
  const label = t.step(
    t.actions[step.action],
    t.joiner[step.action],
    INTEGRATION_NAMES[step.destination],
  );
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
            aria-label={t.actionLabel(index + 1)}
            className={cn(field, 'min-w-0 flex-1')}
            value={step.action}
            onChange={(e) => {
              const action: WorkflowAction = WorkflowActionSchema.parse(e.target.value);
              onChange({ action, destination: destinationFor(action, step.destination) });
            }}
          >
            {(Object.keys(WORKFLOW_DESTINATIONS) as WorkflowAction[]).map((a) => (
              <option key={a} value={a}>
                {t.actions[a]}
              </option>
            ))}
          </Select>
        </span>
        <span className="flex min-w-44 flex-[2] items-center gap-2">
          <span className="min-w-9 shrink-0 text-center text-sm text-secondary">
            {t.joiner[step.action]}
          </span>
          <Select
            aria-label={t.destinationLabel(index + 1)}
            className={cn(field, 'min-w-0 flex-1')}
            value={step.destination}
            onChange={(e) =>
              onChange({
                destination:
                  WORKFLOW_DESTINATIONS[step.action].find((d) => d === e.target.value) ??
                  step.destination,
              })
            }
          >
            {WORKFLOW_DESTINATIONS[step.action].map((d) => (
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
          aria-label={t.include(label)}
        />
        <span className="flex-1 text-xs text-secondary">
          {step.enabled ? t.included : t.skipped}
        </span>
        <Button
          icon="arrow"
          aria-label={t.moveUp(label)}
          className="[&>svg]:-rotate-90"
          disabled={index === 0}
          onClick={() => onMove(-1)}
        />
        <Button
          icon="arrow"
          aria-label={t.moveDown(label)}
          className="[&>svg]:rotate-90"
          disabled={index === count - 1}
          onClick={() => onMove(1)}
        />
        <Button icon="trash" aria-label={t.remove(label)} onClick={onRemove} />
      </div>
    </li>
  );
}

function ExecutionHistory() {
  const t = useMessages(automationMessages).history;
  return (
    <Panel className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-secondary">
        <Icon name="workflow" />
      </span>
      <Heading level={3} className="mt-4">
        {t.title}
      </Heading>
      <p className="mt-2 max-w-md text-sm leading-6 text-secondary">{t.body}</p>
      <Link to="/meetings" className={cn(buttonClass('secondary'), 'group mt-5')}>
        {t.open}
        <Icon name="arrow" className={chevronNudge} />
      </Link>
    </Panel>
  );
}
