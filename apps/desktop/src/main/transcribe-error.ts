// How a transcription fails, as a code the renderer words in the language in use. Electron
// carries only an error's message across IPC (wrapped as "Error invoking remote method"), so
// failures travel as values (TranscribeOutcome) and no one matches on message text.

import type { TranscribeFailureCode } from '../shared/api';

export class TranscribeError extends Error {
  constructor(
    readonly code: TranscribeFailureCode,
    /** the technical trail (an exit code, the addon's message); shown as is, never translated */
    readonly detail = '',
  ) {
    super(detail || code);
    this.name = 'TranscribeError';
  }
}

export function toTranscribeFailure(error: unknown): {
  code: TranscribeFailureCode;
  detail: string;
} {
  if (error instanceof TranscribeError) return { code: error.code, detail: error.detail };
  return { code: 'failed', detail: error instanceof Error ? error.message : String(error) };
}
