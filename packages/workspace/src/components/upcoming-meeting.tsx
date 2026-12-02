import { Badge, Button, Heading, Icon, Panel } from '@evidra/ui';
import { useUiActions } from '../shell/ui-state';

/** The next calendar event, with one click to join and record it. */
export function UpcomingMeeting({ onDismiss }: { onDismiss?: () => void }) {
  const { openDialog } = useUiActions();
  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-6 p-6">
        <div className="hidden h-14 w-14 items-center justify-center rounded-xl border border-line bg-action-subtle text-action sm:flex">
          <Icon name="meeting" className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-3">
            <span className="text-xs font-semibold tracking-wider text-secondary">UP NEXT</span>
            <Badge>In 15 minutes</Badge>
          </div>
          <Heading>Product team sync</Heading>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-secondary">
            <span className="flex items-center gap-1.5">
              <Icon name="clock" className="h-4 w-4" />
              10:30 – 11:15 AM
            </span>
            <span>Google Meet</span>
            <span className="flex items-center gap-1.5">
              <Icon name="users" className="h-4 w-4" />8 participants
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            icon="mic"
            onClick={() =>
              openDialog({ id: 'new-meeting', method: 'join', title: 'Product team sync' })
            }
          >
            Join & record
          </Button>
          {onDismiss && (
            <Button aria-label="Dismiss upcoming meeting" icon="close" onClick={onDismiss} />
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-line bg-canvas px-6 py-3 text-xs text-secondary">
        <Icon name="shield" className="h-4 w-4" />
        Private by default · Participant consent required before recording
      </div>
    </Panel>
  );
}
