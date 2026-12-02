import { formatTime } from '@evidra/core';
import { Badge, Button, Panel, Range, Select } from '@evidra/ui';
import { SPEEDS, type Playback, type Speed } from './use-playback';

const BAR_HEIGHTS = ['h-3', 'h-6', 'h-9', 'h-5', 'h-10', 'h-4', 'h-7'];

export function AudioPlayer({ playback }: { playback: Playback }) {
  const { position, playing, setPlaying, speed, setSpeed, seek, durationSeconds } = playback;
  return (
    <Panel className="sticky top-4 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-semibold">Recording</span>
        <Badge>Preview</Badge>
      </div>
      <div
        role="img"
        aria-label={`Waveform, position ${formatTime(position)}`}
        className="flex h-12 items-center gap-1"
      >
        {Array.from({ length: 44 }, (_, i) => (
          <span
            key={i}
            className={`flex-1 rounded-sm ${i / 44 <= position / durationSeconds ? 'bg-action' : 'bg-wave'} ${BAR_HEIGHTS[i % BAR_HEIGHTS.length]}`}
          />
        ))}
      </div>
      <Range
        aria-label="Recording timeline"
        min={0}
        max={durationSeconds}
        value={position}
        onChange={(e) => seek(Number(e.target.value))}
        className="mt-2 min-h-6 w-full"
      />
      <div className="flex items-center justify-between gap-1">
        <Button aria-label="Skip back 10 seconds" onClick={() => seek(position - 10)}>
          −10
        </Button>
        <Button
          aria-label={playing ? 'Pause playback' : 'Play'}
          icon={playing ? 'pause' : 'play'}
          onClick={() => setPlaying(!playing)}
          className="bg-action-subtle text-action"
        />
        <Button aria-label="Skip forward 10 seconds" onClick={() => seek(position + 10)}>
          +10
        </Button>
        <Select
          aria-label="Playback speed"
          value={speed}
          onChange={(e) => setSpeed(e.target.value as Speed)}
          className="min-h-11 bg-surface text-sm"
        >
          {SPEEDS.map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </Select>
      </div>
      <p className="mt-2 flex justify-between font-mono text-xs text-secondary">
        <span>{formatTime(position)}</span>
        <span>{formatTime(durationSeconds)}</span>
      </p>
      <label className="mt-3 flex items-center gap-3 text-xs text-secondary">
        Volume
        <Range aria-label="Playback volume" className="min-h-6 w-full" />
      </label>
      <p className="mt-3 text-xs leading-5 text-secondary">Audio playback arrives with capture.</p>
    </Panel>
  );
}
