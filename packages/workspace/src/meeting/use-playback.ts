// Recording playback. No audio is attached yet, so the clock is simulated; the
// store's API (position, playing, speed, seek) is what the real <audio>
// element will drive.
//
// It is an external store, not React state: the position changes every
// second while playing, and only its readers may re-render on it. Read with
// usePlaybackValue and a selector that returns a primitive — the player
// selects the position, the transcript only the index of the active segment
// (which changes a few times a minute).

import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { isTypingTarget } from '../shell/use-shortcuts';

export const SPEEDS = ['0.75', '1', '1.5', '2'] as const;
export type Speed = (typeof SPEEDS)[number];

type State = { position: number; playing: boolean; speed: Speed };

export function createPlayback(durationSeconds: number) {
  let state: State = { position: 0, playing: false, speed: '1' };
  const listeners = new Set<() => void>();
  let timer = 0;

  const set = (patch: Partial<State>) => {
    const next = { ...state, ...patch };
    next.position = Math.max(0, Math.min(durationSeconds, next.position));
    // playback stops by itself at the end of the recording
    if (next.position >= durationSeconds) next.playing = false;
    const restartClock = next.playing !== state.playing || next.speed !== state.speed;
    state = next;
    if (restartClock) {
      window.clearInterval(timer);
      if (state.playing) {
        timer = window.setInterval(
          () => set({ position: state.position + Number(state.speed) }),
          1000,
        );
      }
    }
    listeners.forEach((l) => l());
  };

  return {
    durationSeconds,
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    seek: (position: number) => set({ position }),
    setPlaying: (playing: boolean) => set({ playing }),
    toggle: () => set({ playing: !state.playing }),
    setSpeed: (speed: Speed) => set({ speed }),
    dispose: () => window.clearInterval(timer),
  };
}

export type Playback = ReturnType<typeof createPlayback>;

/** One store per recording; `start` (a cited second) moves the playhead. */
export function usePlayback(durationSeconds: number, start = 0) {
  const [store] = useState(() => createPlayback(durationSeconds));

  // a new citation target moves the playhead before the frame paints
  useLayoutEffect(() => store.seek(start), [store, start]);
  useEffect(() => () => store.dispose(), [store]);

  // Space toggles playback unless a control has focus or a dialog is open
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isTypingTarget(e.target) || document.querySelector('[role=dialog]'))
        return;
      e.preventDefault();
      store.toggle();
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [store]);

  return store;
}

/** Subscribes to one primitive slice of the playback state. */
export function usePlaybackValue<T extends string | number | boolean>(
  store: Playback,
  select: (state: State) => T,
): T {
  return useSyncExternalStore(store.subscribe, () => select(store.get()));
}
