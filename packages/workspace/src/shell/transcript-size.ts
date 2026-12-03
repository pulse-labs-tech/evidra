// Transcript text size: a per-device reading preference, like the theme. An
// external store so every transcript on screen changes together.

import { useSyncExternalStore } from 'react';

export const TRANSCRIPT_SIZES = ['standard', 'large'] as const;
export type TranscriptSize = (typeof TRANSCRIPT_SIZES)[number];

const KEY = 'evidra.transcript-size';
const listeners = new Set<() => void>();
// the session's choice, which still applies when storage is unavailable
let chosen: TranscriptSize | null = null;

const read = (): TranscriptSize => {
  if (chosen) return chosen;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'standard' || saved === 'large') return saved;
  } catch {
    // storage unavailable: standard
  }
  return 'standard';
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const setSize = (next: TranscriptSize) => {
  chosen = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // not persisted; `chosen` keeps it for this session
  }
  listeners.forEach((l) => l());
};

export function useTranscriptSize() {
  const size = useSyncExternalStore(subscribe, read, () => 'standard' as TranscriptSize);
  return { size, setSize };
}

/** The class for transcript body text at a size. */
export const transcriptText = (size: TranscriptSize) =>
  size === 'large' ? 'text-lg leading-8' : 'text-base leading-7';
