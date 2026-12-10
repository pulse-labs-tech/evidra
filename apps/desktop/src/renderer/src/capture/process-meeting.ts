// Desktop processMeeting: the recorded take, or the uploaded file decoded into
// one, is transcribed on this device (Whisper large-v3-turbo (Vietnamese fine-tune) in main's utility
// process) and saved as a new meeting with whisper-timed segments; the meeting
// keeps the recording's id.

import {
  formatTime,
  languageName,
  recordedMeeting,
  transcriptSegments,
  type WorkspaceRepository,
} from '@evidra/core';
import { getLocale, getMessages } from '@evidra/i18n';
import { type ProcessMeeting, unavailableProcessing, untitledMeeting } from '@evidra/workspace';
import type { DesktopApi, TranscribeOutcome, TranscribeProgress } from '../../../shared/api';
import { desktopMessages } from '../messages';
import type { DesktopRecorder } from './recorder';

/** ipcRenderer.invoke wraps main's errors: "Error invoking remote method 'x': Error: message". */
const userMessage = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).replace(
    /^Error invoking remote method '[^']+': (?:\w*Error: )?/,
    '',
  );

/** A failed transcription in the language in use: main sends a code and a technical detail. */
function failureText(failure: Extract<TranscribeOutcome, { state: 'failed' }>) {
  const t = getMessages(desktopMessages).transcribeFailed;
  switch (failure.code) {
    case 'model-missing':
      return t.modelMissing;
    case 'recording-missing':
      return t.recordingMissing;
    case 'cancelled':
      return t.cancelled;
    case 'cpu-unsupported':
      return t.cpuUnsupported(failure.detail);
    case 'out-of-memory':
      return t.outOfMemory(failure.detail);
    case 'crashed':
      return t.crashed(failure.detail);
    case 'failed':
      return t.failed(failure.detail);
  }
}

/**
 * Loading is the first few percent, then (when no main language is chosen) listening for the
 * languages spoken up to 10; the transcript follows the audio up to 90, and hearing again what it
 * lost the rest (the stages in @evidra/workspace's ProcessingStages end at the same marks).
 */
const percent = ({ phase, position, duration }: TranscribeProgress) => {
  if (phase === 'loading' || duration <= 0) return 2;
  if (phase === 'listening') return Math.min(10, Math.round(5 + (5 * position) / duration));
  if (phase === 'checking') return Math.min(99, Math.round(90 + (9 * position) / duration));
  return Math.min(90, Math.round(10 + (80 * position) / duration));
};

export function createProcessMeeting({
  api,
  recorder,
  repository,
}: {
  api: DesktopApi['transcription'];
  recorder: DesktopRecorder;
  repository: WorkspaceRepository;
}): ProcessMeeting {
  return (input) => {
    if (!recorder.records(input.method)) return unavailableProcessing(input);

    const t = getMessages(desktopMessages);
    const upload = input.method === 'upload';
    let cancelled = false;
    let recordingId: string | null = null;
    void (async () => {
      const started = performance.now();
      let take;
      if (upload) {
        if (!input.file) throw new Error(t.file.choose);
        input.onProgress(1);
        take = await recorder.importFile(input.file);
      } else {
        take = await recorder.take();
      }
      if (!take) throw new Error(t.nothingRecorded);
      if (cancelled) return;
      recordingId = take.recordingId;
      // what the person chose in Settings, read now: a change applies from the next meeting
      const { language, subLanguage } = await repository.getProfile();
      const outcome = await api.run(
        take.recordingId,
        { language, subLanguage: subLanguage ?? 'none' },
        (progress) => {
          if (!cancelled) input.onProgress(percent(progress));
        },
      );
      if (cancelled) return;
      if (outcome.state === 'failed') throw new Error(failureText(outcome));
      const { spans, timing, suppressedSeconds, recoveredSeconds, otherLanguages } = outcome;
      if (!spans.some((s) => s.text.trim())) {
        throw new Error(upload ? t.file.noSpeech : t.microphone.noSpeech);
      }

      const meeting = recordedMeeting({
        id: take.recordingId,
        title: input.title,
        untitled: untitledMeeting(),
        startedAt: take.startedAt,
        audioSeconds: timing.audioSeconds,
        source: upload ? 'upload' : 'recording',
        language: outcome.language,
      });
      await repository.addMeeting(meeting, transcriptSegments(meeting.id, spans));
      const processingSeconds = (performance.now() - started) / 1000;
      await repository.logActivity(
        meeting.id,
        t.transcribed(
          upload,
          formatTime(Math.round(timing.audioSeconds)),
          formatTime(Math.round(processingSeconds)),
          timing.realTimeFactor.toFixed(2),
        ),
      );
      if (recoveredSeconds > 0) {
        await repository.logActivity(meeting.id, t.recovered(formatTime(recoveredSeconds)));
      }
      for (const { language: spoken, seconds } of otherLanguages) {
        if (seconds > 0) {
          await repository.logActivity(
            meeting.id,
            t.otherLanguage(languageName(spoken, getLocale()), formatTime(seconds)),
          );
        }
      }
      if (suppressedSeconds > 0) {
        await repository.logActivity(meeting.id, t.suppressed(formatTime(suppressedSeconds)));
      }
      recorder.consume();
      input.onDone({
        meetingId: meeting.id,
        timing: { audioSeconds: timing.audioSeconds, processingSeconds },
      });
    })().catch((error: unknown) => {
      if (!cancelled) input.onError(userMessage(error));
    });

    return () => {
      cancelled = true;
      if (recordingId) void api.cancel(recordingId);
    };
  };
}
