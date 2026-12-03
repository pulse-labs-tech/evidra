// Desktop processMeeting: the recorded take is transcribed on this device
// (PhoWhisper medium in main's utility process) and saved as a new meeting
// with VAD-timed segments. Methods the recorder does not capture (upload,
// link) keep the simulated processor and say so.

import {
  formatTime,
  recordedMeeting,
  transcriptSegments,
  type WorkspaceRepository,
} from '@evidra/core';
import { type ProcessMeeting, simulatedProcessing } from '@evidra/workspace';
import type { DesktopApi, TranscribeProgress } from '../../../shared/api';
import type { DesktopRecorder } from './recorder';

/** ipcRenderer.invoke wraps main's errors: "Error invoking remote method 'x': Error: message". */
const userMessage = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).replace(
    /^Error invoking remote method '[^']+': (?:\w*Error: )?/,
    '',
  );

/** Loading is the first few percent; the rest follows the audio transcribed. */
const percent = ({ phase, position, duration }: TranscribeProgress) =>
  phase === 'loading' || duration <= 0
    ? 2
    : Math.min(99, Math.round(5 + (94 * position) / duration));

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
    if (!recorder.records(input.method)) return simulatedProcessing(input);

    let cancelled = false;
    let recordingId: string | null = null;
    void (async () => {
      const take = await recorder.take();
      if (!take) throw new Error('Nothing was recorded.');
      recordingId = take.recordingId;
      const started = performance.now();
      const { spans, timing } = await api.run(take.recordingId, (progress) => {
        if (!cancelled) input.onProgress(percent(progress));
      });
      if (cancelled) return;
      if (!spans.some((s) => s.text.trim())) {
        throw new Error('No speech was detected. Check the microphone and record again.');
      }

      const meeting = recordedMeeting({
        id: crypto.randomUUID(),
        title: input.title,
        startedAt: take.startedAt,
        audioSeconds: timing.audioSeconds,
      });
      await repository.addMeeting(meeting, transcriptSegments(meeting.id, spans));
      const processingSeconds = (performance.now() - started) / 1000;
      await repository.logActivity(
        meeting.id,
        `Transcribed on this device: ${formatTime(Math.round(timing.audioSeconds))} of audio in ` +
          `${formatTime(Math.round(processingSeconds))} (PhoWhisper medium, ` +
          `${timing.realTimeFactor.toFixed(2)}× real time)`,
      );
      recorder.consume();
      input.onDone({
        meetingId: meeting.id,
        sample: false,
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
