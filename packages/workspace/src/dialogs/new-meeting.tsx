// "New meeting": pick a capture method, name it, confirm consent, start.

import { DESKTOP_DOWNLOADS, DESKTOP_LATEST_URL, detectDesktopOs } from '@evidra/core';
import { Button, buttonClass, cn, field, type Glyph, Icon, Input, Select } from '@evidra/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { CaptureContext, useCaptureStatus } from '../capture/capture-context';
import type { CaptureMethod } from '../capture/capture-machine';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

const METHODS: { id: CaptureMethod; label: string; icon: Glyph }[] = [
  { id: 'record', label: 'Record now', icon: 'mic' },
  { id: 'join', label: 'Join meeting', icon: 'meeting' },
  { id: 'upload', label: 'Upload file', icon: 'upload' },
  { id: 'link', label: 'Paste meeting link', icon: 'link' },
];

/** "Họp tuần 12.m4a" → "Họp tuần 12" */
const fileTitle = (file: File) => file.name.replace(/\.[^.]+$/, '').trim();

export function NewMeetingDialog(props: { method?: CaptureMethod; title?: string; url?: string }) {
  const actor = CaptureContext.useActorRef();
  const capture = useCaptureStatus();
  const { recorder } = useServices().platform;
  const navigate = useNavigate();
  const { closeDialog, openDialog } = useUiActions();
  // offer just the methods this device captures for real
  const methods = METHODS.filter((m) => recorder?.records(m.id));
  const [method, setMethod] = useState<CaptureMethod>(
    props.method && methods.some((m) => m.id === props.method) ? props.method : 'record',
  );
  const [title, setTitle] = useState(props.title ?? '');
  const [url, setUrl] = useState(props.url ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [systemAudio, setSystemAudio] = useState(true);
  const [consent, setConsent] = useState(false);
  const real = recorder?.records(method) ?? false;
  const upload = method === 'upload';
  const canChooseAudio = real && !upload && (recorder?.systemAudio ?? false);

  if (!recorder || !methods.length) {
    const download =
      DESKTOP_DOWNLOADS[detectDesktopOs(navigator.userAgent, navigator.maxTouchPoints)];
    return (
      <div className="py-4">
        <p className="text-sm leading-6">
          Recording, joining and transcribing happen on your computer, so they need the Evidra
          desktop app.
        </p>
        <p className="mt-3 text-sm leading-6 text-secondary">
          Nothing is recorded or transcribed in the browser. Meetings you capture in the desktop app
          stay on that computer.
        </p>
        <a
          href={download.url}
          rel="noreferrer"
          className={cn(buttonClass('primary'), 'mt-5 min-h-12 w-full')}
          onClick={closeDialog}
        >
          <Icon name="download" />
          Download for {download.label}
        </a>
        <p className="mt-2 text-center text-xs leading-5 text-secondary">
          Always the newest version · {download.requirements}
        </p>
        <p className="mt-3 rounded-lg bg-subtle px-3 py-2 text-xs leading-5 text-secondary">
          {download.steps}
        </p>
        <p className="mt-3 text-center text-xs leading-5 text-secondary">
          {download.others.map((file) => (
            <span key={file.url}>
              <a
                href={file.url}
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
        <Button className="mt-2 w-full" onClick={closeDialog}>
          Not now
        </Button>
      </div>
    );
  }

  // one capture at a time: the machine would ignore a second START, and the
  // file or recording chosen here would be silently dropped
  if (capture.recording || (capture.processing && !capture.ready && !capture.failed)) {
    return (
      <div className="py-4">
        <p className="text-sm leading-6">
          {capture.recording
            ? `“${capture.title || 'Untitled meeting'}” is still being recorded. End it before you start another meeting.`
            : `“${capture.title || 'Your meeting'}” is being transcribed. Start the next meeting when it is done, or stop it.`}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button onClick={closeDialog}>Close</Button>
          {capture.recording ? (
            <Link to="/capture/live" onClick={closeDialog} className={buttonClass('primary')}>
              Return to recording
            </Link>
          ) : (
            <Button variant="primary" onClick={() => openDialog({ id: 'processing' })}>
              View progress
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        actor.send({
          type: 'START',
          title: title.trim() || (file && upload ? fileTitle(file) : ''),
          method,
          file: upload ? file : null,
          systemAudio: canChooseAudio && systemAudio,
        });
        // joining for real: the meeting opens in the browser while this device records
        if (real && method === 'join') window.open(url, '_blank', 'noopener,noreferrer');
        if (upload) openDialog({ id: 'processing' });
        else closeDialog();
        void navigate({ to: upload ? '/' : '/capture/live' });
      }}
    >
      <p className="mb-5 text-sm text-secondary">Choose how to capture your conversation.</p>
      <div className={cn('grid gap-3', methods.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {methods.map((m) => (
          <Button
            key={m.id}
            type="button"
            aria-pressed={method === m.id}
            onClick={() => setMethod(m.id)}
            className={cn(
              'min-h-24 flex-col items-start justify-between border p-4 text-left active:scale-[0.98]',
              method === m.id
                ? 'border-action bg-accent-subtle text-accent hover:bg-accent-subtle hover:text-accent'
                : 'border-line hover:border-line-strong',
            )}
            icon={m.icon}
          >
            {m.label}
          </Button>
        ))}
      </div>
      <label className="mt-5 block text-sm font-medium">
        Meeting title
        <Input
          className="mt-2 w-full"
          placeholder={
            upload && file ? fileTitle(file) || 'Untitled meeting' : 'e.g. Product team sync'
          }
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      {(method === 'join' || method === 'link') && (
        <label className="mt-4 block text-sm font-medium">
          Meeting URL
          <Input
            required
            type="url"
            pattern="https://.*"
            className="mt-2 w-full"
            placeholder="https://meet.google.com/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </label>
      )}
      {upload && (
        <label className="mt-4 block text-sm font-medium">
          Audio or video file
          <Input
            type="file"
            accept="audio/*,video/*"
            required
            className="mt-2 w-full py-3"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
      )}
      {canChooseAudio && (
        <label className="mt-4 block text-sm font-medium">
          Audio
          <Select
            className={`${field} mt-2 w-full`}
            value={systemAudio ? 'both' : 'mic'}
            onChange={(e) => setSystemAudio(e.target.value === 'both')}
          >
            <option value="both">Microphone and this computer’s sound</option>
            <option value="mic">Microphone only</option>
          </Select>
        </label>
      )}
      <div className={'mt-5 rounded-lg border border-line bg-canvas p-4'}>
        <div className="mb-2 flex items-center gap-2 text-sm font-medium">
          <Icon name="shield" className="h-4 w-4" />
          Privacy & consent
        </div>
        <label className="flex min-h-11 items-start gap-3 text-sm leading-6">
          <input
            required
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-1.5"
          />
          I have informed participants and have permission to record or process this content.
        </label>
      </div>
      <p className="my-4 text-xs leading-5 text-secondary">
        {upload
          ? 'The file is read and transcribed in Vietnamese on this device (PhoWhisper); nothing is uploaded. Most audio and video files work: MP3, M4A, WAV, MP4, WebM.'
          : `Records ${canChooseAudio && systemAudio ? 'your microphone and what this computer plays (the other participants)' : 'your microphone'} on this device${method === 'join' ? '; the meeting link opens in your browser' : ''}. The Vietnamese transcript (PhoWhisper) is made here after the meeting; nothing is uploaded.`}
      </p>
      <Button type="submit" variant="primary" disabled={!consent} icon="arrow" className="w-full">
        {upload ? 'Start transcribing' : 'Start recording'}
      </Button>
    </form>
  );
}
