// What happened to this meeting on this device (transcribed, summary edited,
// passages saved), newest first. Only what really happened is listed. Each line
// is shown in the language it was written in.

import { formatMeetingDate } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Heading, Icon } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { queries } from '../data/queries';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';

export function ActivityTab({ meetingId }: { meetingId: string }) {
  const t = useMessages(meetingMessages).activity;
  const locale = useLocale();
  const services = useServices();
  const { data: activity } = useSuspenseQuery(queries.activity(services, meetingId));
  return (
    <>
      <Heading>{t.title}</Heading>
      {!activity.length && <p className="mt-4 text-sm text-secondary">{t.none}</p>}
      <ol>
        {activity.map((a) => (
          <li key={a.id} className="mt-5 flex gap-3 border-b border-line pb-5 text-sm">
            <Icon name="check" className="text-success" />
            <span className="flex-1">{a.message}</span>
            <time dateTime={a.at} className="text-xs text-secondary">
              {formatMeetingDate(a.at, locale)}
            </time>
          </li>
        ))}
      </ol>
    </>
  );
}
