// The popup's screens. The extension cannot record or transcribe, so each one
// leads to the desktop app, which captures on the device and keeps everything
// there.

import { Badge, Button, Heading, Icon, Panel, ProcessingChip } from '@evidra/ui';
import type { MeetingApp } from './meeting-tab';

export const RELEASES_URL = 'https://github.com/pulse-labs-tech/evidra/releases';

export function ReadyStage({
  app,
  title,
  onStart,
  onHelp,
  onAudio,
}: {
  app: MeetingApp | null;
  title: string | undefined;
  onStart: () => void;
  onHelp: () => void;
  onAudio: () => void;
}) {
  return (
    <>
      <div
        className={`mb-4 flex items-center gap-2 text-xs font-medium ${app ? 'text-success' : 'text-secondary'}`}
      >
        <Icon name={app ? 'check' : 'search'} className="h-4 w-4" />
        {app ? `${app} detected` : 'No supported meeting in this tab'}
        {app && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-success" />}
      </div>
      <Panel className="bg-canvas p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="rounded-lg border border-line bg-surface p-2 text-success">
            <Icon name="meeting" />
          </span>
          <Badge>{app ? 'Records in the desktop app' : 'Waiting for a meeting'}</Badge>
        </div>
        <Heading>{app ? (title ?? app) : 'Ready when you are.'}</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">
          {app
            ? 'The desktop app records this meeting and makes the Vietnamese transcript on your computer. Consent is confirmed before anything is captured.'
            : 'Open Google Meet, Zoom or Teams in this browser.'}
        </p>
      </Panel>
      <Button
        variant="primary"
        className="mt-5 min-h-12 w-full"
        icon={app ? 'mic' : 'meeting'}
        onClick={app ? onStart : onHelp}
      >
        {app ? 'Record in desktop app' : 'How to get started'}
        {app && <Icon name="arrow" className="ml-auto h-4 w-4" />}
      </Button>
      <Button className="mt-2 w-full" onClick={onAudio}>
        Audio options
      </Button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-secondary">
        <Icon name="shield" className="h-3.5 w-3.5" />
        Private by default · Consent before capture
      </p>
    </>
  );
}

export function ConsentStage({
  app,
  onConfirm,
  onBack,
}: {
  app: MeetingApp | null;
  onConfirm: () => void;
  onBack: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onConfirm();
      }}
    >
      <Badge icon="shield">Consent</Badge>
      <Heading className="mt-4">Before you record</Heading>
      <ul className="mt-3 space-y-2 text-sm leading-6 text-secondary">
        <li>The desktop app opens with {app ?? 'this meeting'} prefilled.</li>
        <li>Audio is recorded and transcribed on this computer. Nothing is uploaded.</li>
        <li>You start and stop the recording there.</li>
      </ul>
      <label className="my-4 flex items-start gap-2 text-sm leading-6">
        <input required type="checkbox" className="mt-1.5" />I have informed participants and have
        permission to record this meeting.
      </label>
      <Button type="submit" variant="primary" className="w-full" icon="arrow">
        Open desktop app
      </Button>
      <Button type="button" className="mt-2 w-full" onClick={onBack}>
        Back
      </Button>
    </form>
  );
}

export function AudioStage({ onBack }: { onBack: () => void }) {
  return (
    <>
      <Badge icon="mic">Audio options</Badge>
      <Heading className="mt-4">Where the audio is captured</Heading>
      <p className="mt-3 text-sm leading-7 text-secondary">
        A browser extension cannot record a meeting’s sound or transcribe it on the device, so
        Evidra captures it in the desktop app.
      </p>
      <Panel className="my-4 p-4">
        <Heading level={3}>Microphone and computer sound</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">
          On Windows the desktop app records your microphone and what the computer plays, which is
          the other participants. On other systems it records the microphone only.
        </p>
      </Panel>
      <Panel className="mb-4 p-4">
        <Heading level={3}>Meeting bots</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">
          Inviting a bot to join is not connected yet.
        </p>
      </Panel>
      <Button className="w-full" onClick={onBack}>
        Back
      </Button>
    </>
  );
}

export function LaunchStage({ onBack, onRetry }: { onBack: () => void; onRetry: () => void }) {
  return (
    <>
      <ProcessingChip label="Waiting for the desktop app" />
      <Heading className="mt-4">Continue in Evidra.</Heading>
      <p className="mt-3 text-sm leading-7 text-secondary">
        Your browser asked to open the Evidra desktop app. If nothing opens, the app may not be
        installed.
      </p>
      <ol className="mt-4 space-y-3 text-sm">
        {[
          'Allow the browser to open Evidra',
          'The meeting opens prefilled in the app',
          'Confirm consent and start recording there',
        ].map((step, i) => (
          <li key={step} className="flex items-center gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle font-mono text-xs text-secondary">
              {i + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <Button variant="primary" icon="arrow" className="mt-5 w-full" onClick={onRetry}>
        Try again
      </Button>
      <a
        href={RELEASES_URL}
        target="_blank"
        rel="noreferrer"
        className="mt-2 block rounded-lg border border-line px-4 py-3 text-center text-sm font-medium hover:border-line-strong"
      >
        Download the desktop app
      </a>
      <Button className="mt-2 w-full" onClick={onBack}>
        Back to meeting
      </Button>
    </>
  );
}
