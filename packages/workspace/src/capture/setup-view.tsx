// Before capturing, in one of two ways (BR-SET-03):
// - Record: the checks (a microphone, the consent of the people recorded, the
//   meeting's languages, which sound to record), an optional topic and
//   online-meeting link, and the pill recording keeps in the same place: a
//   grey dot at 00:00, "Import audio file", and "Start recording".
// - Audio file: a file chosen or dropped (checked against the 1 GB limit
//   before it is read), consent to transcribe it, the languages, a topic.
// A file dropped anywhere on the setup opens the second. The capture actor
// takes it from there, and the screen around this turns into the recording or
// the transcription.

import { languageName } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import {
  Button,
  buttonClass,
  cn,
  field,
  Heading,
  Icon,
  Input,
  Segmented,
  Select,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { type DragEvent, type ReactNode, useRef, useState } from 'react';
import { queries } from '../data/queries';
import { captureMessages } from '../messages/capture';
import { useServices } from '../services';
import { useSpokenIn } from '../shell/use-spoken-in';
import { CaptureContext } from './capture-context';
import type { CaptureRecorder } from './capture-machine';
import { FloatingBar, pillClass } from './recording-controls';
import { useMicrophone } from './use-microphone';

export type SetupMode = 'record' | 'upload';

/** The desktop app reads files up to 1 GB; a larger one is refused before it is read. */
const MAX_FILE_BYTES = 1024 ** 3;

/** "Họp tuần 12.m4a" → "Họp tuần 12" */
const fileTitle = (file: File) => file.name.replace(/\.[^.]+$/, '').trim();

const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');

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

function Consent({
  label,
  body,
  checked,
  onChange,
}: {
  label: string;
  body: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface px-3 py-3 text-sm transition-colors duration-150 hover:border-line-strong motion-reduce:transition-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mx-0.5 mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-action)]"
      />
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        <span className="mt-0.5 block leading-5 text-secondary">{body}</span>
      </span>
    </label>
  );
}

export function SetupView({
  recorder,
  prefill,
  mode,
  onMode,
}: {
  recorder: CaptureRecorder;
  prefill: { title?: string; url?: string };
  mode: SetupMode;
  onMode: (mode: SetupMode) => void;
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
  const [file, setFile] = useState<File | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [fileConsent, setFileConsent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // only what this device captures for real is offered
  const canRecordHere = recorder.records('record');
  const canImport = recorder.records('upload');
  const shown: SetupMode = !canImport ? 'record' : !canRecordHere ? 'upload' : mode;

  const languages =
    profile.language === 'auto'
      ? t.anyLanguage
      : [profile.language, profile.subLanguage]
          .filter((code) => code && code !== 'none')
          .map((code) => languageName(code!, locale))
          .join(', ');
  const canRecord = consent && mic !== 'missing';
  const canTranscribe = file !== null && fileConsent;
  const link = url.trim();
  const size = file
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(file.size / 1024 ** 2)
    : '';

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

  const transcribe = () => {
    if (!file || !fileConsent) return;
    actor.send({ type: 'START', title: title.trim() || fileTitle(file), method: 'upload', file });
  };

  /** A chosen or dropped file: kept (not started) until consent is given. */
  const pick = (chosen: File | undefined) => {
    if (!chosen || !canImport) return;
    const fits = chosen.size <= MAX_FILE_BYTES;
    setFile(fits ? chosen : null);
    setTooLarge(!fits);
    if (shown !== 'upload') onMode('upload');
  };
  const choose = () => fileInput.current?.click();

  const dropProps = canImport
    ? {
        onDragOver: (e: DragEvent) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setDragging(true);
        },
        onDragLeave: (e: DragEvent) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        },
        onDrop: (e: DragEvent) => {
          if (!hasFiles(e)) return;
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        },
      }
    : {};

  const topic = (
    <label className="mt-6 block text-sm font-medium">
      {t.topic}
      <Input
        className="mt-2 w-full"
        maxLength={200}
        placeholder={shown === 'upload' && file ? fileTitle(file) : t.topicPlaceholder}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
    </label>
  );
  const languagesCheck = (
    <Check state="open" label={t.languages}>
      <span className="truncate">{languages}</span>
      <Link
        to="/settings"
        className={cn(buttonClass(), '-my-2 -mr-2 min-h-9 shrink-0 px-2 text-xs text-ink')}
      >
        {t.change}
      </Link>
    </Check>
  );

  return (
    <div className="relative flex min-h-0 flex-1 flex-col" {...dropProps}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
        <div className="mx-auto max-w-md pb-32 pt-8">
          {canRecordHere && canImport && (
            <div className="mb-6">
              <Segmented
                label={t.modeLabel}
                value={shown}
                onChange={(value) => onMode(value === 'upload' ? 'upload' : 'record')}
                options={[
                  { value: 'record', label: t.modes.record, icon: 'mic' },
                  { value: 'upload', label: t.modes.upload, icon: 'upload' },
                ]}
              />
            </div>
          )}
          {shown === 'record' ? (
            <>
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
                <Consent
                  label={t.consentLabel}
                  body={t.consent}
                  checked={consent}
                  onChange={setConsent}
                />
                {languagesCheck}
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
              {topic}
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
                <span className="mt-1.5 block text-xs font-normal text-secondary">
                  {t.linkHint}
                </span>
              </label>
              {canImport && <p className="mt-6 text-xs leading-5 text-secondary">{t.fileHint}</p>}
              {!canRecord && (
                <p role="status" className="mt-4 text-sm text-secondary">
                  {consent ? t.needsMic : t.needsConsent}
                </p>
              )}
            </>
          ) : (
            <>
              <Heading level={1}>{t.uploadTitle}</Heading>
              <p className="mt-2 text-sm leading-6 text-secondary">{t.uploadBody(spokenIn)}</p>
              <div className="mt-6">
                {file ? (
                  <div className="flex min-h-16 items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 text-sm">
                    <Icon name="file" className="h-5 w-5 shrink-0 text-secondary" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" title={file.name}>
                        {file.name}
                      </span>
                      <span className="block text-xs text-secondary">{t.fileSize(size)}</span>
                    </span>
                    <Button variant="secondary" className="shrink-0" onClick={choose}>
                      {t.changeFile}
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={choose}
                    className={cn(
                      'flex w-full flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-8 text-center text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-reduce:transition-none',
                      dragging
                        ? 'border-action bg-accent-subtle text-accent'
                        : 'border-line-strong bg-surface hover:bg-subtle active:bg-subtle',
                    )}
                  >
                    <Icon name="upload" className="mb-1 h-6 w-6" />
                    <span className="font-medium">{t.chooseFile}</span>
                    <span className={dragging ? undefined : 'text-secondary'}>{t.dropHere}</span>
                    <span className="mt-2 text-xs text-secondary">{t.formats}</span>
                  </button>
                )}
                {tooLarge && (
                  <p role="alert" className="mt-2 text-sm text-danger">
                    {t.tooLarge}
                  </p>
                )}
              </div>
              <h2 className="mb-2 mt-6 text-xs font-medium text-secondary">{t.checks}</h2>
              <div className="space-y-2">
                <Consent
                  label={t.uploadConsentLabel}
                  body={t.uploadConsent}
                  checked={fileConsent}
                  onChange={setFileConsent}
                />
                {languagesCheck}
              </div>
              {topic}
              {!canTranscribe && (
                <p role="status" className="mt-4 text-sm text-secondary">
                  {file ? t.needsUploadConsent : t.needsFile}
                </p>
              )}
            </>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="audio/*,video/*"
            hidden
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      </div>
      {/* a file held over the setup: where it will go */}
      {dragging && shown === 'record' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-action bg-accent-subtle text-sm font-medium text-accent"
        >
          <Icon name="upload" className="h-6 w-6" />
          {t.uploadTitle}
        </div>
      )}
      <FloatingBar>
        {shown === 'record' ? (
          <div className={pillClass}>
            <span className="flex min-h-11 items-center gap-2.5 rounded-full bg-subtle px-3.5 text-secondary">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-current" />
              <span className="font-mono text-sm font-semibold tabular-nums">00:00</span>
            </span>
            {canImport && (
              <Button variant="secondary" icon="upload" className="rounded-full" onClick={choose}>
                {t.importFile}
              </Button>
            )}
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
        ) : (
          <div className={pillClass}>
            <Button variant="secondary" icon="upload" className="rounded-full" onClick={choose}>
              {file ? t.changeFile : t.chooseFile}
            </Button>
            <Button
              variant="primary"
              icon="file"
              className="rounded-full px-4"
              disabled={!canTranscribe}
              onClick={transcribe}
            >
              {t.transcribe}
            </Button>
          </div>
        )}
      </FloatingBar>
    </div>
  );
}
