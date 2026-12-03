// The recording player. Only this panel re-renders while playing.

import { formatTime } from '@evidra/core';
import { Badge, Button, cn, Panel, Range, Select } from '@evidra/ui';
import { memo } from 'react';
import { SPEEDS, type Playback, type Speed, usePlaybackValue } from './use-playback';

// the demo's decorative waveform (no audio behind it)
const BAR_HEIGHTS = ['h-3', 'h-6', 'h-9', 'h-5', 'h-10', 'h-4', 'h-7'];
export const WAVEFORM_BARS = 44;

export function AudioPlayer({
  playback,
  peaks,
  note,
  className,
}: {
  playback: Playback;
  /** the recording's loudness per bar (0–1); omitted → the demo's decorative bars */
  peaks?: number[];
  note: string;
  className?: string;
}) {
  const position = usePlaybackValue(playback, (s) => s.position);
  const duration = usePlaybackValue(playback, (s) => s.duration);
  const playing = usePlaybackValue(playback, (s) => s.playing);
  const speed = usePlaybackValue(playback, (s) => s.speed);
  const volume = usePlaybackValue(playback, (s) => s.volume);
  const failed = usePlaybackValue(playback, (s) => s.failed);
  const real = playback.src !== undefined;
  return (
    <Panel className={cn('sticky top-4 p-4', className)}>
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-semibold">Recording</span>
        {real ? <Badge icon="shield">On this device</Badge> : <Badge>Preview</Badge>}
      </div>
      <Waveform
        played={Math.round((position / Math.max(1, duration)) * WAVEFORM_BARS)}
        peaks={peaks}
      />
      <Range
        aria-label="Recording timeline"
        min={0}
        max={Math.floor(duration)}
        value={position}
        disabled={failed}
        onChange={(e) => playback.seek(Number(e.target.value))}
        className="mt-2 min-h-6 w-full"
      />
      <div className="flex items-center justify-between gap-1">
        <Button
          aria-label="Skip back 10 seconds"
          disabled={failed}
          onClick={() => playback.seek(position - 10)}
        >
          −10
        </Button>
        <Button
          aria-label={playing ? 'Pause playback' : 'Play'}
          icon={playing ? 'pause' : 'play'}
          disabled={failed}
          onClick={playback.toggle}
          className="bg-action-subtle text-action hover:bg-action-subtle hover:text-action-hover"
        />
        <Button
          aria-label="Skip forward 10 seconds"
          disabled={failed}
          onClick={() => playback.seek(position + 10)}
        >
          +10
        </Button>
        <Select
          aria-label="Playback speed"
          value={speed}
          disabled={failed}
          onChange={(e) => playback.setSpeed(e.target.value as Speed)}
          className="min-h-11 w-20"
        >
          {SPEEDS.map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </Select>
      </div>
      <p className="mt-2 flex justify-between font-mono text-xs tabular-nums text-secondary">
        <span>{formatTime(position)}</span>
        <span>{formatTime(duration)}</span>
      </p>
      <label className="mt-3 flex items-center gap-3 text-xs text-secondary">
        Volume
        <Range
          aria-label="Playback volume"
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          disabled={failed}
          onChange={(e) => playback.setVolume(Number(e.target.value) / 100)}
          className="min-h-6 w-full"
        />
      </label>
      <p className="mt-3 text-xs leading-5 text-secondary">
        {failed ? 'The recording could not be found on this device.' : note}
      </p>
    </Panel>
  );
}

// The bars re-render only when the played count changes, not every second.
// (the position itself is announced by the timeline slider below it)
const Waveform = memo(function Waveform({
  played,
  peaks,
}: {
  played: number;
  peaks: number[] | undefined;
}) {
  return (
    <div aria-hidden="true" className="flex h-12 items-center gap-1">
      {Array.from({ length: WAVEFORM_BARS }, (_, i) => (
        <span
          key={i}
          className={`flex-1 rounded-sm transition-colors duration-300 ${i < played ? 'bg-action' : 'bg-wave'} ${peaks ? '' : BAR_HEIGHTS[i % BAR_HEIGHTS.length]}`}
          // a real recording: the bar's height is its loudness (never thinner than a dot)
          style={
            peaks ? { height: `${Math.max(8, Math.round((peaks[i] ?? 0) * 100))}%` } : undefined
          }
        />
      ))}
    </div>
  );
});
