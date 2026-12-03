// Desktop processMeeting: the recorded take, or the uploaded file decoded into
// one, is transcribed on this device (PhoWhisper medium in main's utility
// process) and saved as a new meeting with VAD-timed segments; the meeting
// keeps the recording's id. A method the recorder does not capture (link)
// keeps the simulated processor and says so.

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

    const upload = input.method === 'upload';
    let cancelled = false;
    let recordingId: string | null = null;
    void (async () => {
      const started = performance.now();
      let take;
      if (upload) {
        if (!input.file) throw new Error('Choose an audio or video file to transcribe.');
        input.onProgress(1);
        take = await recorder.importFile(input.file);
      } else {
        take = await recorder.take();
      }
      if (!take) throw new Error('Nothing was recorded.');
      if (cancelled) return;
      recordingId = take.recordingId;
      const { spans, timing } = await api.run(take.recordingId, (progress) => {
        if (!cancelled) input.onProgress(percent(progress));
      });
      if (cancelled) return;
      if (!spans.some((s) => s.text.trim())) {
        throw new Error(
          upload
            ? 'No speech was detected in this file.'
            : 'No speech was detected. Check the microphone and record again.',
        );
      }

      const meeting = recordedMeeting({
        id: take.recordingId,
        title: input.title,
        startedAt: take.startedAt,
        audioSeconds: timing.audioSeconds,
        source: upload ? 'upload' : 'recording',
      });
      await repository.addMeeting(meeting, transcriptSegments(meeting.id, spans));
      const processingSeconds = (performance.now() - started) / 1000;
      await repository.logActivity(
        meeting.id,
        `${upload ? 'Uploaded file transcribed' : 'Transcribed'} on this device: ` +
          `${formatTime(Math.round(timing.audioSeconds))} of audio in ` +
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
