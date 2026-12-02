import { formatMeetingDate } from '@evidra/core';
import { Heading, Icon } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { queries } from '../data/queries';
import { useServices } from '../services';

const PIPELINE = ['Summary generated', 'Transcript completed', 'Recording uploaded'];

export function ActivityTab({ meetingId }: { meetingId: string }) {
  const services = useServices();
  const { data: activity } = useSuspenseQuery(queries.activity(services, meetingId));
  return (
    <>
      <Heading>Activity & versions</Heading>
      <ol>
        {activity.map((a) => (
          <li key={a.id} className="mt-5 flex gap-3 border-b border-line pb-5 text-sm">
            <Icon name="check" className="text-success" />
            <span className="flex-1">{a.message}</span>
            <time dateTime={a.at} className="text-xs text-secondary">
              {formatMeetingDate(a.at)}
            </time>
          </li>
        ))}
        {PIPELINE.map((step) => (
          <li key={step} className="mt-5 flex gap-3 border-b border-line pb-5 text-sm">
            <Icon name="check" className="text-success" />
            {step}
          </li>
        ))}
      </ol>
    </>
  );
}
