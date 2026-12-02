import { Button, field, Input, Select } from '@evidra/ui';
import { useLogActivity } from '../data/queries';
import { useUiActions } from '../shell/ui-state';

export function ShareMeetingDialog({ meetingId }: { meetingId: string }) {
  const { closeDialog, notify } = useUiActions();
  const logActivity = useLogActivity();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        logActivity.mutate({
          meetingId,
          message: `Invitation prepared for ${String(data.get('email'))} · ${String(data.get('permission'))}`,
        });
        closeDialog();
        notify('Invitation saved · Email delivery is not connected yet');
      }}
    >
      <p className="mb-4 text-sm leading-6 text-secondary">
        Workspace members only. External sharing is disabled.
      </p>
      <label className="block text-sm">
        Member email
        <Input
          required
          name="email"
          type="email"
          autoComplete="off"
          className="mb-4 mt-2 w-full"
          placeholder="teammate@studio.com"
        />
      </label>
      <label className="block text-sm">
        Permission
        <Select name="permission" defaultValue="Viewer" className={`${field} mb-5 mt-2 w-full`}>
          <option>Viewer</option>
          <option>Commenter</option>
          <option>Editor</option>
        </Select>
      </label>
      <Button type="submit" variant="primary" className="w-full">
        Send invitation
      </Button>
    </form>
  );
}
