// The popup's screens. The extension cannot record or transcribe, so each one
// leads to the desktop app, which captures on the device and keeps everything
// there. Ready is one screen: the meeting found in the tab, the consent to tick
// and the way into the app, so recording is two taps and consent is never skipped.

import { DESKTOP_LATEST_URL, desktopDownload, detectDesktopOs } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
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
import { popupMessages } from './messages';

const SUPPORTED: MeetingApp[] = ['Google Meet', 'Zoom', 'Microsoft Teams'];

/** The installer for the system this browser runs on, described in the language in use. */
const useDownload = () =>
  desktopDownload(detectDesktopOs(navigator.userAgent, navigator.maxTouchPoints), useLocale());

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
  const t = useMessages(popupMessages).ready;
  const download = useDownload();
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
          <p className="mt-1.5 text-sm leading-6 text-secondary">{t.note}</p>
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
            {t.consent}
          </label>
          <Button
            variant="primary"
            className="mt-3 min-h-12 w-full"
            icon="mic"
            disabled={!consent}
            onClick={onRecord}
          >
            {t.record}
            <Icon name="arrow" className="ml-auto h-4 w-4" />
          </Button>
        </>
      ) : (
        <>
          <Heading>{t.openMeeting}</Heading>
          <p className="mt-1.5 text-sm leading-6 text-secondary">{t.looks}</p>
          <ol className="mt-4 space-y-3 text-sm">
            <li className="flex items-center gap-3">
              <Step n={1} />
              {t.join}
            </li>
            <li className="flex items-center gap-3">
              <Step n={2} />
              {t.reopen}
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
            href={download.url}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonClass('secondary'), 'mt-5 w-full')}
          >
            <Icon name="download" />
            {t.download(download.label)}
          </a>
        </>
      )}
      <Button className="mt-2 w-full" onClick={onAudio}>
        {t.howAudio}
      </Button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-secondary">
        <Icon name="shield" className="h-3.5 w-3.5" />
        {t.private}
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
  const m = useMessages(popupMessages);
  const t = m.audio;
  return (
    <>
      <BackLink onClick={onBack}>{m.back}</BackLink>
      <Heading>{t.title}</Heading>
      <p className="mt-2 text-sm leading-6 text-secondary">{t.body}</p>
      <Panel className="mt-4 p-4">
        <Heading level={3}>{t.sound}</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">{t.soundBody}</p>
      </Panel>
      <Panel className="mt-3 p-4">
        <Heading level={3}>{t.bots}</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">{t.botsBody}</p>
      </Panel>
    </>
  );
}

export function LaunchStage({ onBack, onRetry }: { onBack: () => void; onRetry: () => void }) {
  const m = useMessages(popupMessages);
  const t = m.launch;
  const download = useDownload();
  return (
    <>
      <BackLink onClick={onBack}>{m.backToMeeting}</BackLink>
      <ProcessingChip label={t.waiting} />
      <Heading className="mt-4">{t.title}</Heading>
      <p className="mt-2 text-sm leading-6 text-secondary">{t.body}</p>
      <ol className="mt-4 space-y-3 text-sm">
        {[t.steps.allow, t.steps.prefilled, t.steps.start].map((step, i) => (
          <li key={step} className="flex items-center gap-3">
            <Step n={i + 1} />
            {step}
          </li>
        ))}
      </ol>
      <Button variant="primary" icon="arrow" className="mt-5 w-full" onClick={onRetry}>
        {t.again}
      </Button>
      <a
        href={download.url}
        target="_blank"
        rel="noreferrer"
        className={cn(buttonClass('secondary'), 'mt-2 w-full')}
      >
        <Icon name="download" />
        {m.ready.download(download.label)}
      </a>
      <p className="mt-2 text-center text-xs text-secondary">{t.newest(download.requirements)}</p>
      <p className="mt-2 rounded-lg bg-subtle px-3 py-2 text-xs leading-5 text-secondary">
        {download.steps}
      </p>
      <p className="mt-2 text-center text-xs text-secondary">
        {download.others.map((file) => (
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
          {t.otherSystems}
        </a>
      </p>
    </>
  );
}
