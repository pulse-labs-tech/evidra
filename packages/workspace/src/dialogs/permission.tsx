// Permission review before anything reads meeting artifacts or writes to an
// external service. OAuth is not wired yet, so confirming records the choice
// locally and says so.

import { Badge, Button, Panel } from '@evidra/ui';
import { useLogActivity, useSetConnected, useUpdateAutomation } from '../data/queries';
import { type PermissionAction, useUiActions } from '../shell/ui-state';

export function PermissionDialog({ action }: { action: PermissionAction }) {
  const { closeDialog, notify } = useUiActions();
  const setConnected = useSetConnected();
  const updateAutomation = useUpdateAutomation();
  const logActivity = useLogActivity();

  const confirm = async () => {
    if (action.kind === 'connect') {
      await setConnected.mutateAsync({ id: action.integration, connected: true });
    } else if (action.kind === 'reconnect-jira') {
      await updateAutomation.mutateAsync({ jiraSync: 'ok' });
      logActivity.mutate({ meetingId: 'product', message: 'Jira sync retried' });
    } else {
      await updateAutomation.mutateAsync({ enabled: true });
    }
    closeDialog();
    notify('Permissions confirmed · Saved on this device');
  };

  return (
    <>
      <Badge tone="warning" icon="shield">
        Permission review
      </Badge>
      <p className="mt-4 text-sm leading-7">
        This action reads meeting artifacts and may write tasks or messages to an external service.
        Only selected content should leave your workspace.
      </p>
      <Panel className="my-5 p-4">
        <p className="text-sm font-medium">Requested access</p>
        <ul className="mt-2 text-sm leading-7 text-secondary">
          <li>Transcript: read</li>
          <li>Summary and action items: read</li>
          <li>External tasks/messages: write</li>
        </ul>
      </Panel>
      <p className="mb-5 text-xs text-secondary">
        Account sign-in for this service is not connected yet; no credentials are requested.
      </p>
      <Button variant="primary" className="w-full" onClick={() => void confirm()}>
        Confirm permissions
      </Button>
    </>
  );
}
