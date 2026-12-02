// Recording playback position. No audio is attached yet, so the clock is
// simulated; the API (position, playing, speed, seek) is what the real
// <audio> element will drive.

import { useEffect, useState } from 'react';
import { isTypingTarget } from '../shell/use-shortcuts';

export const SPEEDS = ['0.75', '1', '1.5', '2'] as const;
export type Speed = (typeof SPEEDS)[number];

export function usePlayback(durationSeconds: number, start = 0) {
  const [position, setPosition] = useState(start);
  const [requested, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>('1');

  // a new citation target moves the playhead there (adjusted during render,
  // so the transcript never paints the old position first)
  const [target, setTarget] = useState(start);
  if (start !== target) {
    setTarget(start);
    setPosition(start);
  }

  // playback stops by itself at the end of the recording
  const playing = requested && position < durationSeconds;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(
      () => setPosition((p) => Math.min(durationSeconds, p + Number(speed))),
      1000,
    );
    return () => clearInterval(timer);
  }, [playing, speed, durationSeconds]);

  // Space toggles playback unless a control has focus
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isTypingTarget(e.target) || document.querySelector('[role=dialog]'))
        return;
      e.preventDefault();
      setPlaying((p) => !p);
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);

  const seek = (seconds: number) => setPosition(Math.max(0, Math.min(durationSeconds, seconds)));
  return { position, playing, setPlaying, speed, setSpeed, seek, durationSeconds };
}

export type Playback = ReturnType<typeof usePlayback>;
