// "AI realtime": where deadlines, action items and decisions will appear as
// they are said. No AI model runs in Evidra yet, so the panel says that,
// rather than showing anything that looks like a result.

import { useMessages } from '@evidra/i18n';
import { Badge, Heading } from '@evidra/ui';
import { meetingMessages } from '../messages/meeting';

export function AiPanel() {
  const t = useMessages(meetingMessages).ai;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Heading level={3} className="flex-1">
          {t.title}
        </Heading>
        <Badge>{t.notConnected}</Badge>
      </div>
      <p className="mt-3 text-sm leading-6 text-secondary">{t.body}</p>
    </>
  );
}
