// Recording playback. With a `src` (a recording on this device) an <audio>
// element plays it and drives the state; without one (the web demo) the clock
// is simulated with the same API.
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

type State = {
  /** whole seconds, so readers re-render at most once a second */
  position: number;
  duration: number;
  playing: boolean;
  speed: Speed;
  /** 0–1 */
  volume: number;
  /** the recording could not be loaded */
  failed: boolean;
};

export function createPlayback(durationSeconds: number, src?: string) {
  let state: State = {
    position: 0,
    duration: durationSeconds,
    playing: false,
    speed: '1',
    volume: 1,
    failed: false,
  };
  const listeners = new Set<() => void>();
  const emit = (patch: Partial<State>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };
  const clamp = (position: number) => Math.max(0, Math.min(state.duration, position));
  const base = {
    src,
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };

  if (src) {
    let audio: HTMLAudioElement | null = null;
    return {
      ...base,
      /** Creates the <audio> element; the returned cleanup releases it. */
      connect() {
        const element = new Audio();
        element.preload = 'metadata';
        element.src = src;
        element.currentTime = state.position;
        element.playbackRate = Number(state.speed);
        element.volume = state.volume;
        const sync = () => {
          const position = Math.floor(element.currentTime);
          if (position !== state.position || element.paused === state.playing) {
            emit({ position, playing: !element.paused });
          }
        };
        element.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(element.duration)) emit({ duration: element.duration });
        });
        for (const type of ['timeupdate', 'play', 'pause', 'ended']) {
          element.addEventListener(type, sync);
        }
        element.addEventListener('error', () => emit({ failed: true, playing: false }));
        audio = element;
        return () => {
          element.pause();
          element.removeAttribute('src');
          element.load();
          if (audio === element) audio = null;
          emit({ playing: false });
        };
      },
      seek(position: number) {
        const target = clamp(position);
        if (audio) audio.currentTime = target;
        emit({ position: Math.floor(target) });
      },
      play() {
        audio?.play().catch(() => emit({ failed: true }));
      },
      toggle() {
        if (!audio) return;
        if (!audio.paused) audio.pause();
        else audio.play().catch(() => emit({ failed: true }));
      },
      setSpeed(speed: Speed) {
        if (audio) audio.playbackRate = Number(speed);
        emit({ speed });
      },
      setVolume(volume: number) {
        const level = Math.max(0, Math.min(1, volume));
        if (audio) audio.volume = level;
        emit({ volume: level });
      },
    };
  }

  let timer = 0;
  const set = (patch: Partial<State>) => {
    const next = { ...state, ...patch };
    next.position = clamp(next.position);
    // playback stops by itself at the end of the recording
    if (next.position >= state.duration) next.playing = false;
    const restartClock = next.playing !== state.playing || next.speed !== state.speed;
    emit(next);
    if (restartClock) {
      window.clearInterval(timer);
      if (state.playing) {
        timer = window.setInterval(
          () => set({ position: state.position + Number(state.speed) }),
          1000,
        );
      }
    }
  };
  return {
    ...base,
    connect: () => () => set({ playing: false }),
    seek: (position: number) => set({ position }),
    play: () => set({ playing: true }),
    toggle: () => set({ playing: !state.playing }),
    setSpeed: (speed: Speed) => set({ speed }),
    setVolume: (volume: number) => set({ volume }),
  };
}

export type Playback = ReturnType<typeof createPlayback>;

/** One store per recording; `start` (a cited second) moves the playhead. */
export function usePlayback(durationSeconds: number, start = 0, src?: string) {
  const [store, setStore] = useState(() => createPlayback(durationSeconds, src));
  // another meeting on the same screen: a new store, made during render
  if (store.src !== src) setStore(createPlayback(durationSeconds, src));

  // a new citation target moves the playhead before the frame paints
  useLayoutEffect(() => store.seek(start), [store, start]);
  useEffect(() => store.connect(), [store]);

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
