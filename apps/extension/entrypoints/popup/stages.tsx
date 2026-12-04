// The popup's screens. The extension cannot record or transcribe, so each one
// leads to the desktop app, which captures on the device and keeps everything
// there. Ready is one screen: the meeting found in the tab, the consent to tick
// and the way into the app, so recording is two taps and consent is never skipped.

import { DESKTOP_DOWNLOADS, DESKTOP_LATEST_URL, detectDesktopOs } from '@evidra/core';
import {
  Badge,
  buttonClass,
  Button,
  cn,
  Heading,
  Icon,
  MeetingCover,
  Panel,
  ProcessingChip,
} from '@evidra/ui';
import { useState } from 'react';
import type { MeetingApp } from './meeting-tab';

const SUPPORTED: MeetingApp[] = ['Google Meet', 'Zoom', 'Microsoft Teams'];

/** The installer for the system this browser runs on. */
const download = () =>
  DESKTOP_DOWNLOADS[detectDesktopOs(navigator.userAgent, navigator.maxTouchPoints)];

/** The way back from a sub-screen: top-left, where a back link is expected. */
function BackLink({ onClick, children }: { onClick: () => void; children: string }) {
  return (
    <Button className="group -ml-3 mb-3 min-h-9" onClick={onClick}>
      <Icon
        name="chevron"
        className="h-4 w-4 rotate-180 transition-transform duration-150 group-hover:-translate-x-0.5"
      />
      {children}
    </Button>
  );
}

export function ReadyStage({
  app,
  url,
  title,
  onRecord,
  onAudio,
}: {
  app: MeetingApp | null;
  url: string | undefined;
  title: string | undefined;
  onRecord: () => void;
  onAudio: () => void;
}) {
  const [consent, setConsent] = useState(false);
  return (
    <>
      {app ? (
        <>
          <div className="relative aspect-[2/1] overflow-hidden rounded-2xl border border-line bg-subtle">
            <MeetingCover seed={url ?? app} />
            <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink">
              <Icon name="meeting" className="h-3.5 w-3.5 text-accent" />
              {app}
            </span>
          </div>
          <Heading className="mt-4 line-clamp-2 break-words">{title ?? app}</Heading>
          <p className="mt-1.5 text-sm leading-6 text-secondary">
            Recorded and transcribed in the Evidra desktop app, on this computer. Nothing is
            uploaded.
          </p>
          <label
            className={cn(
              'mt-4 flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm leading-6 transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-surface motion-reduce:transition-none',
              consent
                ? 'border-accent bg-accent-subtle'
                : 'border-line hover:border-line-strong hover:bg-subtle',
            )}
          >
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-action outline-none"
            />
            I have informed participants and have permission to record this meeting.
          </label>
          <Button
            variant="primary"
            className="mt-3 min-h-12 w-full"
            icon="mic"
            disabled={!consent}
            onClick={onRecord}
          >
            Record in desktop app
            <Icon name="arrow" className="ml-auto h-4 w-4" />
          </Button>
        </>
      ) : (
        <>
          <Heading>Open a meeting to start.</Heading>
          <p className="mt-1.5 text-sm leading-6 text-secondary">
            Evidra looks at the tab you have open, only while this popup is showing.
          </p>
          <ol className="mt-4 space-y-3 text-sm">
            <li className="flex items-center gap-3">
              <Step n={1} />
              Join a call in this browser
            </li>
            <li className="flex items-center gap-3">
              <Step n={2} />
              Open Evidra again from the toolbar
            </li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            {SUPPORTED.map((name) => (
              <Badge key={name} icon="meeting">
                {name}
              </Badge>
            ))}
          </div>
          <a
            href={download().url}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonClass('secondary'), 'mt-5 w-full')}
          >
            <Icon name="download" />
            Download for {download().label}
          </a>
        </>
      )}
      <Button className="mt-2 w-full" onClick={onAudio}>
        How audio is captured
      </Button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-secondary">
        <Icon name="shield" className="h-3.5 w-3.5" />
        Private by default · Consent before capture
      </p>
    </>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-subtle font-mono text-xs text-secondary">
      {n}
    </span>
  );
}

export function AudioStage({ onBack }: { onBack: () => void }) {
  return (
    <>
      <BackLink onClick={onBack}>Back</BackLink>
      <Heading>Where the audio is captured</Heading>
      <p className="mt-2 text-sm leading-6 text-secondary">
        A browser extension cannot record a meeting’s sound or transcribe it on the device, so
        Evidra captures it in the desktop app.
      </p>
      <Panel className="mt-4 p-4">
        <Heading level={3}>Microphone and computer sound</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">
          On Windows the desktop app records your microphone and what the computer plays, which is
          the other participants. On other systems it records the microphone only.
        </p>
      </Panel>
      <Panel className="mt-3 p-4">
        <Heading level={3}>Meeting bots</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">
          Inviting a bot to join is not connected yet.
        </p>
      </Panel>
    </>
  );
}

export function LaunchStage({ onBack, onRetry }: { onBack: () => void; onRetry: () => void }) {
  return (
    <>
      <BackLink onClick={onBack}>Back to meeting</BackLink>
      <ProcessingChip label="Waiting for the desktop app" />
      <Heading className="mt-4">Continue in Evidra.</Heading>
      <p className="mt-2 text-sm leading-6 text-secondary">
        Your browser asked to open the Evidra desktop app. If nothing opens, the app may not be
        installed.
      </p>
      <ol className="mt-4 space-y-3 text-sm">
        {[
          'Allow the browser to open Evidra',
          'The meeting opens prefilled in the app',
          'Start recording there',
        ].map((step, i) => (
          <li key={step} className="flex items-center gap-3">
            <Step n={i + 1} />
            {step}
          </li>
        ))}
      </ol>
      <Button variant="primary" icon="arrow" className="mt-5 w-full" onClick={onRetry}>
        Open the app again
      </Button>
      <a
        href={download().url}
        target="_blank"
        rel="noreferrer"
        className={cn(buttonClass('secondary'), 'mt-2 w-full')}
      >
        <Icon name="download" />
        Download for {download().label}
      </a>
      <p className="mt-2 text-center text-xs text-secondary">
        Always the newest version · {download().requirements}
      </p>
      <p className="mt-2 rounded-lg bg-subtle px-3 py-2 text-xs leading-5 text-secondary">
        {download().steps}
      </p>
      <p className="mt-2 text-center text-xs text-secondary">
        {download().others.map((file) => (
          <span key={file.url}>
            <a
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-ink focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {file.label}
            </a>
            {' · '}
          </span>
        ))}
        <a
          href={DESKTOP_LATEST_URL}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-ink focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Other systems
        </a>
      </p>
    </>
  );
}
