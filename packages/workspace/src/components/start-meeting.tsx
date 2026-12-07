// Home's ways to start: record or upload where this device can (desktop), the
// download where it cannot (web); and, on desktop, the one thing that blocks a
// first transcript: a speech model that is not downloaded yet.

import { DESKTOP_DOWNLOADS, detectDesktopOs } from '@evidra/core';
import { Button, buttonClass, chevronNudge, cn, Icon } from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { speechModelQuery } from '../data/speech-model';
import type { SpeechModel } from '../platform';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

export function StartActions() {
  const { recorder } = useServices().platform;
  const { openDialog } = useUiActions();
  if (!recorder) {
    const download =
      DESKTOP_DOWNLOADS[detectDesktopOs(navigator.userAgent, navigator.maxTouchPoints)];
    return (
      <a
        href={download.url}
        rel="noreferrer"
        className={buttonClass('primary')}
        title={`${download.requirements}. Always the newest version.`}
      >
        <Icon name="download" />
        Download for {download.label}
      </a>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="primary"
        icon="mic"
        onClick={() => openDialog({ id: 'new-meeting', method: 'record' })}
      >
        Record
      </Button>
      <Button
        variant="secondary"
        icon="upload"
        onClick={() => openDialog({ id: 'new-meeting', method: 'upload' })}
      >
        Upload a file
      </Button>
    </div>
  );
}

/** Shown only while the speech model is missing: without it nothing can be transcribed. */
export function SpeechModelReminder() {
  const { speechModel } = useServices().platform;
  return speechModel ? <Reminder model={speechModel} /> : null;
}

function Reminder({ model }: { model: SpeechModel }) {
  const { data: status } = useQuery(speechModelQuery(model));
  if (!status || status.state === 'ready') return null;
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning-subtle py-2 pl-4 pr-2 text-sm text-warning">
      <span className="flex items-center gap-2">
        <Icon name="warning" className="h-4 w-4" />
        Download the speech model before your first transcript.
      </span>
      <Link to="/settings" className={cn(buttonClass(), 'group text-ink hover:bg-surface/60')}>
        Open Settings
        <Icon name="arrow" className={chevronNudge} />
      </Link>
    </div>
  );
}
