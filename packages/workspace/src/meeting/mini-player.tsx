// A compact player that sticks under the top edge while a long transcript
// scrolls, for screens too narrow for the full player beside it. Only this
// bar re-renders while playing.

import { formatTime } from '@evidra/core';
import { Badge, Button, Range } from '@evidra/ui';
import { type Playback, usePlaybackValue } from './use-playback';

export function MiniPlayer({ playback }: { playback: Playback }) {
  const position = usePlaybackValue(playback, (s) => s.position);
  const playing = usePlaybackValue(playback, (s) => s.playing);
  const durationSeconds = usePlaybackValue(playback, (s) => s.duration);
  return (
    <div className="sticky top-0 z-20 -mx-4 mb-5 mt-5 flex items-center gap-3 border-y border-line bg-surface px-4 py-1 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 xl:hidden">
      <Button
        aria-label={playing ? 'Pause playback' : 'Play'}
        icon={playing ? 'pause' : 'play'}
        onClick={playback.toggle}
        className="bg-action-subtle text-action hover:bg-action-subtle hover:text-action-hover"
      />
      <div className="min-w-0 flex-1">
        <Range
          aria-label="Recording timeline"
          min={0}
          max={durationSeconds}
          value={position}
          onChange={(e) => playback.seek(Number(e.target.value))}
          className="min-h-6 w-full"
        />
        <p className="flex justify-between font-mono text-xs tabular-nums text-secondary">
          <span>{formatTime(position)}</span>
          <span>{formatTime(durationSeconds)}</span>
        </p>
      </div>
      {playback.src !== undefined ? (
        <Badge icon="shield">On this device</Badge>
      ) : (
        <Badge>Preview</Badge>
      )}
    </div>
  );
}
