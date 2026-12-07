import { needsAttention } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { type Glyph, Button } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useCaptureResult, useCaptureStatus } from '../capture/capture-context';
import { queries } from '../data/queries';
import { commonMessages } from '../messages/common';
import { shellMessages } from '../messages/shell';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

/** `id` names what the notice is about, in no language: "seen" is remembered by it. */
type Notice = { id: string; text: string; icon: Glyph; go: () => Promise<void> };

/**
 * What needs the user, from real state: the capture that just finished or
 * failed, and action items without an owner or date.
 */
export function useNotifications(): Notice[] {
  const t = useMessages(shellMessages).notices;
  const common = useMessages(commonMessages);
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
        id: `ready:${created.id}`,
        text: t.transcriptReady(created.title),
        icon: 'bell',
        go: () => navigate({ to: '/meetings/$meetingId', params: { meetingId: created.id } }),
      },
    capture.failed && {
      // by the capture's title, so a second failure is a new notice, not the one already seen
      id: `failed:${capture.title}`,
      text: t.needsAttention(capture.title || common.yourMeeting),
      icon: 'warning',
      go: () => Promise.resolve(openDialog({ id: 'processing' })),
    },
    open > 0 &&
      openIn && {
        id: `actions:${openIn.id}:${open}`,
        text: t.actionItems(open),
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
  const t = useMessages(shellMessages).notices;
  const { closeDialog } = useUiActions();
  const items = useNotifications();

  if (!items.length) {
    return <p className="py-6 text-center text-sm text-secondary">{t.caughtUp}</p>;
  }
  return (
    <div className="space-y-3">
      {items.map((n) => (
        <Button
          key={n.id}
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
