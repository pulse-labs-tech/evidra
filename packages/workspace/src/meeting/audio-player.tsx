// The recording player. Only this panel re-renders while playing.

import { formatTime } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Button, cn, Icon, Panel, Range, Select } from '@evidra/ui';
import { memo } from 'react';
import { meetingMessages } from '../messages/meeting';
import { SPEEDS, type Playback, type Speed, usePlaybackValue } from './use-playback';

export const WAVEFORM_BARS = 44;

export function AudioPlayer({
  playback,
  peaks,
  note,
  className,
}: {
  playback: Playback;
  /** the recording's loudness per bar (0–1); omitted → flat bars until it loads */
  peaks?: number[];
  note: string;
  className?: string;
}) {
  const t = useMessages(meetingMessages).player;
  const position = usePlaybackValue(playback, (s) => s.position);
  const duration = usePlaybackValue(playback, (s) => s.duration);
  const playing = usePlaybackValue(playback, (s) => s.playing);
  const speed = usePlaybackValue(playback, (s) => s.speed);
  const volume = usePlaybackValue(playback, (s) => s.volume);
  const failed = usePlaybackValue(playback, (s) => s.failed);
  return (
    <Panel className={cn('sticky top-4 p-4', className)}>
      <div className="mb-3 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Icon name="mic" className="h-4 w-4 text-accent" />
          {t.recording}
        </span>
      </div>
      <Waveform
        played={Math.round((position / Math.max(1, duration)) * WAVEFORM_BARS)}
        peaks={peaks}
      />
      <Range
        aria-label={t.timeline}
        min={0}
        max={Math.floor(duration)}
        value={position}
        disabled={failed}
        onChange={(e) => playback.seek(Number(e.target.value))}
        className="mt-2 min-h-6 w-full"
      />
      {/* the transport sits on an accent tint: skip is quiet accent text, play is
          the one solid, round control */}
      <div className="mt-3 flex items-center justify-between gap-1 rounded-lg bg-accent-subtle p-1.5">
        <Button
          aria-label={t.back10}
          disabled={failed}
          onClick={() => playback.seek(position - 10)}
          className="font-mono text-accent hover:bg-accent/10 hover:text-accent disabled:hover:bg-transparent disabled:hover:text-accent"
        >
          −10
        </Button>
        <Button
          aria-label={playing ? t.pause : t.play}
          icon={playing ? 'pause' : 'play'}
          disabled={failed}
          onClick={playback.toggle}
          className="h-12 w-12 rounded-full bg-action text-on-action hover:bg-action-hover hover:text-on-action"
        />
        <Button
          aria-label={t.forward10}
          disabled={failed}
          onClick={() => playback.seek(position + 10)}
          className="font-mono text-accent hover:bg-accent/10 hover:text-accent disabled:hover:bg-transparent disabled:hover:text-accent"
        >
          +10
        </Button>
        <Select
          aria-label={t.speed}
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
        <span className="font-medium text-accent">{formatTime(position)}</span>
        <span>{formatTime(duration)}</span>
      </p>
      <label className="mt-3 flex items-center gap-3 text-xs text-secondary">
        {t.volume}
        <Range
          aria-label={t.volumeLabel}
          min={0}
          max={100}
          value={Math.round(volume * 100)}
          disabled={failed}
          onChange={(e) => playback.setVolume(Number(e.target.value) / 100)}
          className="min-h-6 w-full"
        />
      </label>
      <p className="mt-3 text-xs leading-5 text-secondary">
        {/* no recording at all (the web sample) is not a recording gone missing */}
        {failed ? (playback.src === undefined ? t.none : t.missing) : note}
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
          className={`flex-1 rounded-sm transition-colors duration-300 ${i < played ? 'bg-action' : 'bg-wave'}`}
          // a real recording: the bar's height is its loudness (never thinner than a dot)
          style={{ height: `${Math.max(8, Math.round((peaks?.[i] ?? 0) * 100))}%` }}
        />
      ))}
    </div>
  );
});
