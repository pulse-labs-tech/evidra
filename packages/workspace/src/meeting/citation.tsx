// A transcript timestamp that previews the cited excerpt and opens it in place.

import { formatTime, type Segment } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { type CitationSource, SourceCitation } from '@evidra/ui';
import { commonMessages } from '../messages/common';
import { meetingMessages } from '../messages/meeting';

export function Citation({
  seconds,
  segments,
  onOpen,
}: {
  seconds: number | number[];
  segments: Segment[];
  onOpen: (seconds: number) => void;
}) {
  const { citation } = useMessages(meetingMessages);
  const common = useMessages(commonMessages);
  const times = Array.isArray(seconds) ? seconds : [seconds];
  const sources: CitationSource[] = times.flatMap((t) => {
    const s = segments.find((segment) => segment.startSeconds === t);
    return s
      ? [
          {
            id: String(t),
            title: `${common.speaker(s.speaker)} · ${formatTime(t)}`,
            excerpt: s.text,
          },
        ]
      : [];
  });
  return (
    <SourceCitation
      label={formatTime(times[0] ?? 0)}
      sources={sources}
      labels={citation}
      actionLabel={citation.open}
      onAction={(source) => onOpen(Number(source.id))}
    />
  );
}
