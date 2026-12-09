// Personal notes are plain text, one note per line. A line that starts with a
// time in brackets ("[02:34] …") belongs to that moment of the recording: the
// form notes are written in while recording, by a bookmark and by "Save to
// notes" in the transcript. Any other line is a note without a time.

import { formatTime } from './format';

export type NoteLine = {
  /** the moment it belongs to, or null for a line written without one */
  seconds: number | null;
  text: string;
};

// "[02:34]", "[01:02:05]", and the "[62:05]" of notes written before hours were shown
const STAMP = /^\[(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)\]\s*/;

/** The notes' lines, blank ones left out. */
export const parseNotes = (text: string): NoteLine[] =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const stamp = STAMP.exec(line);
      if (!stamp) return { seconds: null, text: line };
      const seconds = Number(stamp[1] ?? 0) * 3600 + Number(stamp[2]) * 60 + Number(stamp[3]);
      return { seconds, text: line.slice(stamp[0].length) };
    });

/** 154, "Pricing" → "[02:34] Pricing" */
export const noteLine = (seconds: number, text: string) =>
  `[${formatTime(seconds)}] ${text.replace(/\s+/g, ' ').trim()}`;

/** The notes with `line` added at the end, on a line of its own. */
export const appendNote = (notes: string, line: string) => {
  const kept = notes.trimEnd();
  return kept ? `${kept}\n${line}` : line;
};
