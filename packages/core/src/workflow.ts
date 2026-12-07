// The post-meeting workflow the user sets up: what happens after they confirm a
// meeting's action items. Nothing here runs yet: it needs the AI model (summary,
// action items) and integrations, which are not connected. The workflow is kept
// so it is ready when they are.

import type { IntegrationId, WorkflowAction, WorkflowStep } from './schemas';

export const INTEGRATION_NAMES: Record<IntegrationId, string> = {
  'google-calendar': 'Google Calendar',
  slack: 'Slack',
  notion: 'Notion',
  jira: 'Jira',
  zoom: 'Zoom',
  'microsoft-teams': 'Microsoft Teams',
  linear: 'Linear',
  telegram: 'Telegram',
  email: 'Email',
};

export const WORKFLOW_ACTIONS: Record<
  WorkflowAction,
  { label: string; destinations: readonly IntegrationId[] }
> = {
  'create-tasks': { label: 'Create tasks', destinations: ['jira', 'linear', 'notion'] },
  'send-summary': { label: 'Send the summary', destinations: ['slack', 'telegram', 'email'] },
};

/** Where a workflow can send its output, each through an MCP server once connected. */
export const DESTINATIONS: readonly { id: IntegrationId; does: string }[] = [
  { id: 'jira', does: 'Creates the confirmed action items as issues' },
  { id: 'linear', does: 'Creates the confirmed action items as issues' },
  { id: 'notion', does: 'Adds the confirmed action items to a database' },
  { id: 'slack', does: 'Posts the summary to a channel' },
  { id: 'telegram', does: 'Sends the summary to a chat' },
  { id: 'email', does: 'Emails the summary to the participants' },
];

/** "Create tasks in Jira" · "Send the summary to Telegram" */
export const describeStep = (step: Pick<WorkflowStep, 'action' | 'destination'>) =>
  `${WORKFLOW_ACTIONS[step.action].label} ${step.action === 'create-tasks' ? 'in' : 'to'} ${INTEGRATION_NAMES[step.destination]}`;

/** A step's destination after its action changes: kept when it fits, else the action's first. */
export const destinationFor = (action: WorkflowAction, current: IntegrationId) =>
  WORKFLOW_ACTIONS[action].destinations.includes(current)
    ? current
    : WORKFLOW_ACTIONS[action].destinations[0]!;

/** Moves the step at `from` by `by` places (−1 up, +1 down), clamped to the list. */
export function moveStep<T>(steps: readonly T[], from: number, by: number): T[] {
  const to = Math.max(0, Math.min(steps.length - 1, from + by));
  const next = [...steps];
  const [step] = next.splice(from, 1);
  if (step !== undefined) next.splice(to, 0, step);
  return next;
}
