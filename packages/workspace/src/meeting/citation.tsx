// A transcript timestamp that previews the cited excerpt and opens it in place.

import { formatTime, type Segment } from '@evidra/core';
import { type CitationSource, SourceCitation } from '@evidra/ui';

export function Citation({
  seconds,
  segments,
  onOpen,
}: {
  seconds: number | number[];
  segments: Segment[];
  onOpen: (seconds: number) => void;
}) {
  const times = Array.isArray(seconds) ? seconds : [seconds];
  const sources: CitationSource[] = times.flatMap((t) => {
    const s = segments.find((segment) => segment.startSeconds === t);
    return s ? [{ id: String(t), title: `${s.speaker} · ${formatTime(t)}`, excerpt: s.text }] : [];
  });
  return (
    <SourceCitation
      label={formatTime(times[0] ?? 0)}
      sources={sources}
      actionLabel="Open in transcript"
      onAction={(source) => onOpen(Number(source.id))}
    />
  );
}
