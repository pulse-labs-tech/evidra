// The New meeting dialog's form: three ways to capture, as cards (Record now, Join
// meeting, Upload file), a title, the quick settings (languages, which sound to
// record) folded away, the consent of the people recorded, and one button.
// - Record / Join: starts the recording screen (Join opens the meeting link in the
//   browser while this computer records).
// - Upload: a file chosen or dropped (checked against the 1 GB limit before it is
//   read); the transcription dialog takes this one's place.
// A file dropped anywhere on the form selects Upload.

import { languageName } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Button, buttonClass, cn, field, type Glyph, Icon, Input, Select } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { type DragEvent, type FormEvent, useRef, useState } from 'react';
import { queries } from '../data/queries';
import { captureMessages } from '../messages/capture';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';
import { useSpokenIn } from '../shell/use-spoken-in';
import { CaptureContext } from './capture-context';
import type { CaptureRecorder } from './capture-machine';
import { useMicrophone } from './use-microphone';

export type SetupMode = 'record' | 'join' | 'upload';

const MODES: { id: SetupMode; icon: Glyph }[] = [
  { id: 'record', icon: 'mic' },
  { id: 'join', icon: 'meeting' },
  { id: 'upload', icon: 'upload' },
];

/** The desktop app reads files up to 1 GB; a larger one is refused before it is read. */
const MAX_FILE_BYTES = 1024 ** 3;

/** "Họp tuần 12.m4a" → "Họp tuần 12" */
const fileTitle = (file: File) => file.name.replace(/\.[^.]+$/, '').trim();

const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');

export function SetupForm({
  recorder,
  prefill,
}: {
  recorder: CaptureRecorder;
  prefill: { mode?: SetupMode; title?: string; url?: string };
}) {
  const t = useMessages(captureMessages).setup;
  const locale = useLocale();
  const spokenIn = useSpokenIn();
  const services = useServices();
  const { data: profile } = useSuspenseQuery(queries.profile(services));
  const actor = CaptureContext.useActorRef();
  const { closeDialog, openDialog } = useUiActions();
  const navigate = useNavigate();
  const mic = useMicrophone();

  // only what this device captures for real is offered
  const modes = MODES.filter((m) => recorder.records(m.id));
  const wanted: SetupMode = prefill.mode ?? (prefill.url ? 'join' : 'record');
  const [chosen, setMode] = useState<SetupMode>(wanted);
  const mode = modes.some((m) => m.id === chosen) ? chosen : (modes[0]?.id ?? 'record');
  const [title, setTitle] = useState(prefill.title ?? '');
  const [url, setUrl] = useState(prefill.url ?? '');
  const [systemAudio, setSystemAudio] = useState(true);
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [quick, setQuick] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const upload = mode === 'upload';
  const join = mode === 'join';
  const canImport = modes.some((m) => m.id === 'upload');
  const canChooseAudio = !upload && recorder.systemAudio;
  const link = url.trim();

  const languages =
    profile.language === 'auto'
      ? t.anyLanguage
      : [profile.language, profile.subLanguage]
          .filter((code) => code && code !== 'none')
          .map((code) => languageName(code!, locale))
          .join(', ');
  const size = file
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(file.size / 1024 ** 2)
    : '';

  // what still holds the button back, the first one first
  const holdBack = upload
    ? !file
      ? t.needsFile
      : !consent
        ? t.needsConsent
        : null
    : join && !link.startsWith('https://')
      ? t.needsLink
      : mic === 'missing'
        ? t.needsMic
        : !consent
          ? t.needsConsent
          : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (holdBack) return;
    if (upload) {
      actor.send({
        type: 'START',
        title: title.trim() || fileTitle(file!),
        method: 'upload',
        file,
      });
      openDialog({ id: 'processing' });
      return;
    }
    actor.send({
      type: 'START',
      title: title.trim(),
      method: join ? 'join' : 'record',
      systemAudio: canChooseAudio && systemAudio,
    });
    // joining: the meeting opens in the browser while this computer records
    if (join) window.open(link, '_blank', 'noopener,noreferrer');
    closeDialog();
    void navigate({ to: '/capture/live' });
  };

  /** A chosen or dropped file: kept (not started) until consent is given. */
  const pick = (picked: File | undefined) => {
    if (!picked || !canImport) return;
    const fits = picked.size <= MAX_FILE_BYTES;
    setFile(fits ? picked : null);
    setTooLarge(!fits);
    setMode('upload');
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

  return (
    <form onSubmit={submit} className="relative" {...dropProps}>
      <p className="mb-5 text-sm text-secondary">{t.choose}</p>
      <div
        role="group"
        aria-label={t.modeLabel}
        className={cn('grid gap-3', modes.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}
      >
        {modes.map((m) => (
          <Button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => setMode(m.id)}
            icon={m.icon}
            className={cn(
              'min-h-24 flex-col items-start justify-between border p-4 text-left active:scale-[0.98]',
              mode === m.id
                ? 'border-action bg-accent-subtle text-accent hover:bg-accent-subtle hover:text-accent'
                : 'border-line hover:border-line-strong',
            )}
          >
            {t.methods[m.id]}
          </Button>
        ))}
      </div>

      <label className="mt-5 block text-sm font-medium">
        {t.titleLabel}
        <Input
          className="mt-2 w-full"
          maxLength={200}
          placeholder={upload && file ? fileTitle(file) : t.titlePlaceholder}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>

      {join && (
        <label className="mt-4 block text-sm font-medium">
          {t.linkLabel}
          <Input
            required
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
      )}

      {upload && (
        <div className="mt-4">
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
                'flex w-full flex-col items-center gap-1 rounded-lg border border-dashed px-4 py-6 text-center text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface motion-reduce:transition-none',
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
      )}

      <div className="mt-4 flex justify-center">
        <Button
          type="button"
          aria-expanded={quick}
          aria-controls="quick-settings"
          onClick={() => setQuick((open) => !open)}
          className="text-xs"
        >
          {t.quick}
          <span aria-hidden="true" className="w-3 text-center">
            {quick ? '−' : '+'}
          </span>
        </Button>
      </div>
      {quick && (
        <div id="quick-settings" className="mt-2 grid gap-3 sm:grid-cols-2">
          <div className="text-sm font-medium">
            {t.languages}
            <div className="mt-2 flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface pl-3 pr-1 text-sm font-normal">
              <span className="min-w-0 flex-1 truncate">{languages}</span>
              <Link
                to="/settings"
                onClick={closeDialog}
                className={cn(buttonClass(), 'min-h-9 shrink-0 px-2 text-xs text-ink')}
              >
                {t.change}
              </Link>
            </div>
          </div>
          {canChooseAudio ? (
            <label className="text-sm font-medium">
              {t.audio}
              <Select
                className={cn(field, 'mt-2 w-full')}
                value={systemAudio ? 'both' : 'mic'}
                onChange={(e) => setSystemAudio(e.target.value === 'both')}
              >
                <option value="both">{t.audioBoth}</option>
                <option value="mic">{t.audioMic}</option>
              </Select>
            </label>
          ) : (
            !upload && (
              <div className="text-sm font-medium">
                {t.microphone}
                <div className="mt-2 flex min-h-11 items-center rounded-md border border-line bg-surface px-3 text-sm font-normal">
                  {t.mic[mic]}
                </div>
              </div>
            )
          )}
        </div>
      )}

      <div className="mt-5 rounded-lg border border-line bg-canvas p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium">
          <Icon name="shield" className="h-4 w-4" />
          {t.privacy}
        </div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-6">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1.5 h-4 w-4 shrink-0 accent-[var(--color-action)]"
          />
          {t.consent}
        </label>
      </div>

      <p className="mt-4 text-xs leading-5 text-secondary">
        {upload
          ? t.uploadNote(spokenIn)
          : t.recordNote(canChooseAudio && systemAudio, join, spokenIn)}
      </p>
      <p role="status" className="mt-3 min-h-5 text-sm text-secondary">
        {holdBack}
      </p>
      <Button
        type="submit"
        variant="primary"
        icon="arrow"
        disabled={holdBack !== null}
        className="mt-2 w-full"
      >
        {upload ? t.transcribe : join ? t.joinRecording : t.startRecording}
      </Button>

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
      {/* a file held over the form: where it will go */}
      {dragging && !upload && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 z-20 flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-action bg-accent-subtle text-sm font-medium text-accent"
        >
          <Icon name="upload" className="h-6 w-6" />
          {t.uploadTitle}
        </div>
      )}
    </form>
  );
}
