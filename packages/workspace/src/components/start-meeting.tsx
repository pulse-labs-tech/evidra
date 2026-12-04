// Home's call to action when no calendar is connected (real data): record or
// upload, transcribed on this device. Reminds to install the speech model first.

import { DESKTOP_DOWNLOADS, detectDesktopOs } from '@evidra/core';
import { Button, buttonClass, chevronNudge, cn, Heading, Icon, Panel } from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { SpeechModel } from '../platform';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { speechModelQuery } from '../data/speech-model';

export function StartMeeting() {
  const { speechModel, recorder } = useServices().platform;
  const { openDialog } = useUiActions();
  const download =
    DESKTOP_DOWNLOADS[detectDesktopOs(navigator.userAgent, navigator.maxTouchPoints)];
  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-6 p-6">
        <div className="hidden h-14 w-14 items-center justify-center rounded-lg bg-accent-subtle text-accent sm:flex">
          <Icon name="mic" className="h-7 w-7" />
        </div>
        <div className="min-w-0 flex-1">
          <Heading>
            {recorder ? 'Record or upload a meeting' : 'Recording needs the desktop app'}
          </Heading>
          <p className="mt-2 max-w-prose text-sm leading-6 text-secondary">
            {recorder
              ? 'Vietnamese speech is transcribed on this computer with PhoWhisper, every passage with the time it was said. Nothing is uploaded.'
              : 'Recording and transcription run in the Evidra desktop app, on your computer. This web version has no recorder or speech model, so it shows only meetings stored in this browser.'}
          </p>
        </div>
        {!recorder && (
          <a
            href={download.url}
            rel="noreferrer"
            className={buttonClass('primary')}
            title={`${download.requirements}. Always the newest version.`}
          >
            <Icon name="download" />
            Download for {download.label}
          </a>
        )}
        {recorder && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              icon="mic"
              onClick={() => openDialog({ id: 'new-meeting', method: 'record' })}
            >
              Record now
            </Button>
            <Button
              variant="secondary"
              icon="upload"
              onClick={() => openDialog({ id: 'new-meeting', method: 'upload' })}
            >
              Upload a file
            </Button>
          </div>
        )}
      </div>
      {speechModel ? <ModelReminder model={speechModel} /> : <PrivacyNote />}
    </Panel>
  );
}

function ModelReminder({ model }: { model: SpeechModel }) {
  const { data: status } = useQuery(speechModelQuery(model));
  if (!status || status.state === 'ready') return <PrivacyNote />;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-warning-subtle px-6 py-2 text-sm text-warning">
      <span className="flex items-center gap-2">
        <Icon name="warning" className="h-4 w-4" />
        Download the speech model in Settings before your first transcript.
      </span>
      <Link
        to="/settings"
        className={cn(buttonClass(), 'group -mr-3 text-ink hover:bg-surface/60')}
      >
        Open Settings
        <Icon name="arrow" className={chevronNudge} />
      </Link>
    </div>
  );
}

function PrivacyNote() {
  return (
    <div className="flex items-center gap-2 border-t border-line bg-canvas px-6 py-3 text-xs text-secondary">
      <Icon name="shield" className="h-4 w-4" />
      Private by default · Participant consent required before recording
    </div>
  );
}
