// Before recording: the checks (a microphone, the consent of the people
// recorded, the meeting's languages, which sound to record), an optional topic
// and online-meeting link, and the pill that recording keeps in the same place:
// a grey dot at 00:00, "Import audio file", and "Start recording" as the one
// emphasised action. Starting needs consent and a microphone; importing needs
// consent. The capture actor takes it from there, and the screen around this
// turns into the recording.

import { languageName } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Button, buttonClass, cn, field, Heading, Icon, Input, Select } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useRef, useState } from 'react';
import { queries } from '../data/queries';
import { captureMessages } from '../messages/capture';
import { useServices } from '../services';
import { useSpokenIn } from '../shell/use-spoken-in';
import { CaptureContext } from './capture-context';
import type { CaptureRecorder } from './capture-machine';
import { FloatingBar, pillClass } from './recording-controls';
import { useMicrophone } from './use-microphone';

/** "Họp tuần 12.m4a" → "Họp tuần 12" */
const fileTitle = (file: File) => file.name.replace(/\.[^.]+$/, '').trim();

function Check({
  state,
  label,
  children,
}: {
  state: 'ok' | 'problem' | 'open';
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-12 items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-sm">
      {state === 'ok' ? (
        <Icon name="check" className="h-5 w-5 shrink-0 text-success" />
      ) : state === 'problem' ? (
        <Icon name="warning" className="h-5 w-5 shrink-0 text-warning" />
      ) : (
        <span
          aria-hidden="true"
          className="mx-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-line-strong"
        />
      )}
      <span className="font-medium">{label}</span>
      <span className="ml-auto flex min-w-0 items-center gap-2 text-right text-secondary">
        {children}
      </span>
    </div>
  );
}

export function SetupView({
  recorder,
  prefill,
}: {
  recorder: CaptureRecorder;
  prefill: { title?: string; url?: string };
}) {
  const t = useMessages(captureMessages).setup;
  const locale = useLocale();
  const spokenIn = useSpokenIn();
  const services = useServices();
  const { data: profile } = useSuspenseQuery(queries.profile(services));
  const actor = CaptureContext.useActorRef();
  const mic = useMicrophone();
  const [title, setTitle] = useState(prefill.title ?? '');
  const [url, setUrl] = useState(prefill.url ?? '');
  const [systemAudio, setSystemAudio] = useState(true);
  const [consent, setConsent] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const languages =
    profile.language === 'auto'
      ? t.anyLanguage
      : [profile.language, profile.subLanguage]
          .filter((code) => code && code !== 'none')
          .map((code) => languageName(code!, locale))
          .join(', ');
  const canRecord = consent && mic !== 'missing';
  const link = url.trim();

  const start = () => {
    if (!canRecord) return;
    const join = link.startsWith('https://');
    actor.send({
      type: 'START',
      title: title.trim(),
      method: join ? 'join' : 'record',
      systemAudio: recorder.systemAudio && systemAudio,
    });
    // joining: the meeting opens in the browser while this computer records
    if (join) window.open(link, '_blank', 'noopener,noreferrer');
  };

  const importFile = (file: File | undefined) => {
    if (!file || !consent) return;
    actor.send({
      type: 'START',
      title: title.trim() || fileTitle(file),
      method: 'upload',
      file,
    });
  };

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="mx-auto max-w-md pb-32 pt-8">
          <Heading level={1}>{t.title}</Heading>
          <p className="mt-2 text-sm leading-6 text-secondary">{t.body(spokenIn)}</p>
          <h2 className="mb-2 mt-6 text-xs font-medium text-secondary">{t.checks}</h2>
          <div className="space-y-2">
            <Check
              state={mic === 'found' ? 'ok' : mic === 'missing' ? 'problem' : 'open'}
              label={t.microphone}
            >
              {t.mic[mic]}
            </Check>
            <label
              className={cn(
                'flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border bg-surface px-3 py-3 text-sm transition-colors duration-150 motion-reduce:transition-none',
                consent ? 'border-line' : 'border-line hover:border-line-strong',
              )}
            >
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mx-0.5 mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-action)]"
              />
              <span className="min-w-0">
                <span className="block font-medium">{t.consentLabel}</span>
                <span className="mt-0.5 block leading-5 text-secondary">{t.consent}</span>
              </span>
            </label>
            <Check state="open" label={t.languages}>
              <span className="truncate">{languages}</span>
              <Link
                to="/settings"
                className={cn(buttonClass(), '-my-2 -mr-2 min-h-9 shrink-0 px-2 text-xs text-ink')}
              >
                {t.change}
              </Link>
            </Check>
            {recorder.systemAudio && (
              <Check state="open" label={t.audio}>
                <Select
                  aria-label={t.audio}
                  className={cn(field, '-my-1 min-h-9 max-w-52 text-xs')}
                  value={systemAudio ? 'both' : 'mic'}
                  onChange={(e) => setSystemAudio(e.target.value === 'both')}
                >
                  <option value="both">{t.audioBoth}</option>
                  <option value="mic">{t.audioMic}</option>
                </Select>
              </Check>
            )}
          </div>
          <label className="mt-6 block text-sm font-medium">
            {t.topic}
            <Input
              className="mt-2 w-full"
              maxLength={200}
              placeholder={t.topicPlaceholder}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="mt-4 block text-sm font-medium">
            {t.link}
            <Input
              type="url"
              inputMode="url"
              pattern="https://.*"
              className="mt-2 w-full"
              placeholder="https://meet.google.com/…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <span className="mt-1.5 block text-xs font-normal text-secondary">{t.linkHint}</span>
          </label>
          <p className="mt-6 text-xs leading-5 text-secondary">{t.fileHint}</p>
          <input
            ref={fileInput}
            type="file"
            accept="audio/*,video/*"
            hidden
            onChange={(e) => {
              importFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {!canRecord && (
            <p role="status" className="mt-4 text-sm text-secondary">
              {consent ? t.needsMic : t.needsConsent}
            </p>
          )}
        </div>
      </div>
      <FloatingBar>
        <div className={pillClass}>
          <span className="flex min-h-11 items-center gap-2.5 rounded-full bg-subtle px-3.5 text-secondary">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-current" />
            <span className="font-mono text-sm font-semibold tabular-nums">00:00</span>
          </span>
          <Button
            variant="secondary"
            icon="upload"
            className="rounded-full"
            disabled={!consent}
            onClick={() => fileInput.current?.click()}
          >
            {t.importFile}
          </Button>
          <Button
            variant="primary"
            icon="mic"
            className="rounded-full px-4"
            disabled={!canRecord}
            onClick={start}
          >
            {t.start}
          </Button>
        </div>
      </FloatingBar>
    </>
  );
}
