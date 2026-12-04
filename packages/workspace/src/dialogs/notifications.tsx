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
 * failed, and action items without an owner or date.
 */
export function useNotifications(): Notice[] {
  const services = useServices();
  const navigate = useNavigate();
  const { openDialog } = useUiActions();
  const capture = useCaptureStatus();
  const result = useCaptureResult();
  const { data: actionItems } = useSuspenseQuery(queries.actionItems(services));
  const { data: meetings } = useSuspenseQuery(queries.meetings(services));
  const open = needsAttention(actionItems);
  const openIn = meetings.find(
    (m) => m.id === actionItems.find((a) => !a.done && (!a.owner || !a.due))?.meetingId,
  );
  const created = result ? meetings.find((m) => m.id === result.meetingId) : null;

  const notices: (Notice | false | null | undefined)[] = [
    capture.ready &&
      created && {
        text: `Transcript ready · ${created.title}`,
        icon: 'bell',
        go: () => navigate({ to: '/meetings/$meetingId', params: { meetingId: created.id } }),
      },
    capture.failed && {
      text: `${capture.title || 'Your meeting'} needs attention`,
      icon: 'warning',
      go: () => Promise.resolve(openDialog({ id: 'processing' })),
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
