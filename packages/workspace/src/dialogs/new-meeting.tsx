// "New meeting": record or transcribe a file (the form), the way to the desktop
// app where nothing can be captured (the browser), or, while a meeting is
// still being recorded or transcribed, the way back to it: one capture at a
// time, so a second one is never silently dropped.

import { useMessages } from '@evidra/i18n';
import { Button, buttonClass } from '@evidra/ui';
import { Link } from '@tanstack/react-router';
import { useCaptureStatus } from '../capture/capture-context';
import { type SetupMode, SetupForm } from '../capture/setup-view';
import { DesktopNeeded } from '../components/desktop-needed';
import { captureMessages } from '../messages/capture';
import { commonMessages } from '../messages/common';
import { shellMessages } from '../messages/shell';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export function NewMeetingDialog(props: { mode?: SetupMode; title?: string; url?: string }) {
  const t = useMessages(captureMessages).setup;
  const common = useMessages(commonMessages);
  const shell = useMessages(shellMessages);
  const { recorder } = useServices().platform;
  const capture = useCaptureStatus();
  const { closeDialog, openDialog } = useUiActions();

  if (!recorder) return <DesktopNeeded />;
  if (capture.recording || (capture.processing && !capture.ready && !capture.failed)) {
    return (
      <>
        <p className="text-sm leading-6">
          {capture.recording
            ? t.busyRecording(capture.title || common.untitledMeeting)
            : t.busyTranscribing(capture.title || common.yourMeeting)}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button onClick={closeDialog}>{common.close}</Button>
          {capture.recording ? (
            <Link to="/capture/live" onClick={closeDialog} className={buttonClass('primary')}>
              {shell.returnToRecording}
            </Link>
          ) : (
            <Button variant="primary" onClick={() => openDialog({ id: 'processing' })}>
              {t.viewProgress}
            </Button>
          )}
        </div>
      </>
    );
  }
  return <SetupForm recorder={recorder} prefill={props} />;
}
