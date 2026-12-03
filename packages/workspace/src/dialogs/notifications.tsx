import { needsAttention } from '@evidra/core';
import { type Glyph, Button } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useCaptureResult, useCaptureStatus } from '../capture/capture-context';
import { queries } from '../data/queries';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

type Notice = { text: string; icon: Glyph; go: () => Promise<void> };

/**
 * What needs the user, from real state: the capture that just finished or
 * failed, action items without an owner or date, and (demo) the failed sync.
 */
export function useNotifications(): Notice[] {
  const services = useServices();
  const navigate = useNavigate();
  const capture = useCaptureStatus();
  const result = useCaptureResult();
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const { data: automation } = useSuspenseQuery(queries.automation(services));
  const open = needsAttention(actionItems);
  const openIn = meetings.find(
    (m) => m.id === actionItems.find((a) => !a.done && (!a.owner || !a.due))?.meetingId,
  );
  const created = result && !result.sample ? meetings.find((m) => m.id === result.meetingId) : null;

  const notices: (Notice | false | null | undefined)[] = [
    services.platform.demo && {
      text: 'Transcript and cited summary ready',
      icon: 'bell',
      go: () =>
        navigate({
          to: '/meetings/$meetingId',
          params: { meetingId: 'product' },
          search: { tab: 'overview' },
        }),
    },
    capture.ready &&
      created && {
        text: `Transcript ready · ${created.title}`,
        icon: 'bell',
        go: () => navigate({ to: '/meetings/$meetingId', params: { meetingId: created.id } }),
      },
    capture.failed && {
      text: `${capture.title || 'Your meeting'} needs attention`,
      icon: 'warning',
      go: () => navigate({ to: '/capture/processing' }),
    },
    open > 0 &&
      openIn && {
        text: `${open} action ${open === 1 ? 'item needs' : 'items need'} attention`,
        icon: 'bell',
        go: () =>
          navigate({
            to: '/meetings/$meetingId',
            params: { meetingId: openIn.id },
            search: { tab: 'actions' },
          }),
      },
    automation.jiraSync === 'failed' && {
      text: 'Jira sync needs reconnection',
      icon: 'warning',
      go: () => navigate({ to: '/automations', search: { tab: 'history' } }),
    },
  ];
  return notices.filter((n) => !!n);
}

export function NotificationsDialog() {
  const { closeDialog } = useUiActions();
  const items = useNotifications();

  if (!items.length) {
    return <p className="py-6 text-center text-sm text-secondary">You’re all caught up.</p>;
  }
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
