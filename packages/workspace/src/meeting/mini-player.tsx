// A compact player over the transcript, for while the Info panel (and the full
// player in it) is closed. Only this bar re-renders while playing. A meeting
// with no recording (the web sample) has nothing to play, so no bar; a
// recording that will not load says so.

import { formatTime } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Button, Range } from '@evidra/ui';
import { meetingMessages } from '../messages/meeting';
import { type Playback, usePlaybackValue } from './use-playback';

export function MiniPlayer({ playback }: { playback: Playback }) {
  const t = useMessages(meetingMessages).player;
  const position = usePlaybackValue(playback, (s) => s.position);
  const playing = usePlaybackValue(playback, (s) => s.playing);
  const durationSeconds = usePlaybackValue(playback, (s) => s.duration);
  const failed = usePlaybackValue(playback, (s) => s.failed);
  if (playback.src === undefined) return null;
  return (
    <div className="flex items-center gap-3 border-b border-line bg-surface px-5 py-1 sm:px-6">
      <Button
        aria-label={playing ? t.pause : t.play}
        icon={playing ? 'pause' : 'play'}
        disabled={failed}
        onClick={playback.toggle}
        className="rounded-full bg-action text-on-action hover:bg-action-hover hover:text-on-action disabled:hover:bg-action disabled:hover:text-on-action"
      />
      <div className="min-w-0 flex-1">
        <Range
          aria-label={t.timeline}
          min={0}
          max={Math.floor(durationSeconds)}
          value={position}
          disabled={failed}
          onChange={(e) => playback.seek(Number(e.target.value))}
          className="min-h-6 w-full"
        />
        {failed ? (
          <p className="truncate text-xs text-secondary">{t.missing}</p>
        ) : (
          <p className="flex justify-between font-mono text-xs tabular-nums text-secondary">
            <span className="font-medium text-accent">{formatTime(position)}</span>
            <span>{formatTime(durationSeconds)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
