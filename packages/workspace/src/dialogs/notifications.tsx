import { needsAttention } from '@evidra/core';
import { Button } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { queries } from '../data/queries';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export function NotificationsDialog() {
  const services = useServices();
  const navigate = useNavigate();
  const { closeDialog } = useUiActions();
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const open = needsAttention(actionItems);

  const items = [
    {
      text: 'Transcript and cited summary ready',
      icon: 'bell' as const,
      go: () =>
        navigate({
          to: '/meetings/$meetingId',
          params: { meetingId: 'product' },
          search: { tab: 'overview' },
        }),
    },
    open > 0 && {
      text: `${open} action ${open === 1 ? 'item needs' : 'items need'} attention`,
      icon: 'bell' as const,
      go: () =>
        navigate({
          to: '/meetings/$meetingId',
          params: { meetingId: 'product' },
          search: { tab: 'actions' },
        }),
    },
    automation.jiraSync === 'failed' && {
      text: 'Jira sync needs reconnection',
      icon: 'warning' as const,
      go: () => navigate({ to: '/automations', search: { tab: 'history' } }),
    },
  ].filter((item) => !!item);

  return (
    <div className="space-y-3">
      {items.map((n) => (
        <Button
          key={n.text}
          icon={n.icon}
          className="min-h-16 w-full justify-start border border-line p-4 text-left text-ink hover:border-line-strong active:scale-100"
          onClick={() => {
            closeDialog();
            void n.go();
          }}
        >
          {n.text}
        </Button>
      ))}
    </div>
  );
}
