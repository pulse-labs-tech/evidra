// The post-meeting workflow the user sets up: what happens after they confirm a
// meeting's action items. Nothing here runs yet: it needs the AI model (summary,
// action items) and integrations, which are not connected. The workflow is kept
// so it is ready when they are. Words for these live with the screens (messages);
// this file holds what does not depend on a language.

import type { IntegrationId, WorkflowAction } from './schemas';

/** Brand names: the makers' own, the same in every language. */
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

/** Where each action can send its output, each through an MCP server once connected. */
export const WORKFLOW_DESTINATIONS: Record<WorkflowAction, readonly IntegrationId[]> = {
  'create-tasks': ['jira', 'linear', 'notion'],
  'send-summary': ['slack', 'telegram', 'email'],
};

/** Every place a workflow can send to, in the order the Integrations page lists them. */
export const DESTINATION_IDS: readonly IntegrationId[] =
  Object.values(WORKFLOW_DESTINATIONS).flat();

/** A step's destination after its action changes: kept when it fits, else the action's first. */
export const destinationFor = (action: WorkflowAction, current: IntegrationId) =>
  WORKFLOW_DESTINATIONS[action].includes(current) ? current : WORKFLOW_DESTINATIONS[action][0]!;

/** Moves the step at `from` by `by` places (−1 up, +1 down), clamped to the list. */
export function moveStep<T>(steps: readonly T[], from: number, by: number): T[] {
  const to = Math.max(0, Math.min(steps.length - 1, from + by));
  const next = [...steps];
  const [step] = next.splice(from, 1);
  if (step !== undefined) next.splice(to, 0, step);
  return next;
}
