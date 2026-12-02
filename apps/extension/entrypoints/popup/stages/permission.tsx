import { Badge, Button, Heading, Icon } from '@evidra/ui';
import { useState } from 'react';
import type { CaptureSettings } from '../settings';

export function PermissionStage({
  settings,
  onStart,
  onCancel,
}: {
  settings: CaptureSettings;
  onStart: () => void;
  onCancel: () => void;
}) {
  const [consent, setConsent] = useState(false);
  return (
    <>
      <Badge icon="shield">Before we begin</Badge>
      <Heading className="mt-4">Confirm consent</Heading>
      <p className="mt-3 text-sm leading-6 text-secondary">
        Evidra uses your microphone and this tab’s audio to capture both sides of the conversation.
      </p>
      <ul className="my-5 space-y-3 rounded-lg border border-line bg-canvas p-4 text-sm">
        <li className="flex items-center gap-2">
          <Icon name="mic" />
          {settings.mic ? 'Microphone audio' : 'Microphone off'}
        </li>
        <li className="flex items-center gap-2">
          <Icon name="panel" />
          {settings.tabAudio ? 'This meeting tab’s audio' : 'Tab audio off'}
        </li>
      </ul>
      <label className="flex min-h-11 items-start gap-3 text-sm leading-6">
        <input
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          type="checkbox"
          className="mt-1.5"
        />
        All participants have been informed and consent to recording.
      </label>
      <p className="my-4 text-xs leading-5 text-secondary">
        Audio capture is not connected yet: the session keeps time and bookmarks only.
      </p>
      <Button disabled={!consent} variant="primary" className="w-full" icon="mic" onClick={onStart}>
        Start recording
      </Button>
      <Button className="mt-2 w-full" onClick={onCancel}>
        Cancel
      </Button>
    </>
  );
}
