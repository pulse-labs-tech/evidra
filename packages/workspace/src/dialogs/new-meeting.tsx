// "New meeting": pick a capture method, name it, confirm consent, start.

import { Button, cn, field, type Glyph, Icon, Input, Select } from '@evidra/ui';
import { useNavigate } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { CaptureContext } from '../capture/capture-context';
import type { CaptureMethod } from '../capture/capture-machine';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

const METHODS: { id: CaptureMethod; label: string; icon: Glyph }[] = [
  { id: 'record', label: 'Record now', icon: 'mic' },
  { id: 'join', label: 'Join meeting', icon: 'meeting' },
  { id: 'upload', label: 'Upload file', icon: 'upload' },
  { id: 'link', label: 'Paste meeting link', icon: 'link' },
];

// the demo's settings: shown, not applied
const QUICK_SETTINGS = [
  ['Language', 'Auto detect', 'Tiếng Việt', 'English'],
  ['Template', 'General meeting', 'Product sync'],
  ['Audio source', 'Microphone + system', 'Microphone'],
  ['Processing', 'On this device', 'Cloud'],
] as const;

/** "Họp tuần 12.m4a" → "Họp tuần 12" */
const fileTitle = (file: File) => file.name.replace(/\.[^.]+$/, '').trim();

export function NewMeetingDialog(props: { method?: CaptureMethod; title?: string }) {
  const capture = CaptureContext.useActorRef();
  const { demo, recorder } = useServices().platform;
  const navigate = useNavigate();
  const { closeDialog } = useUiActions();
  // real data only: offer just the methods this device captures for real
  const methods = demo ? METHODS : METHODS.filter((m) => recorder?.records(m.id));
  const [method, setMethod] = useState<CaptureMethod>(
    props.method && methods.some((m) => m.id === props.method) ? props.method : 'record',
  );
  const [title, setTitle] = useState(props.title ?? '');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [systemAudio, setSystemAudio] = useState(true);
  const [consent, setConsent] = useState(false);
  const [quick, setQuick] = useState(false);
  const quickId = useId();
  const real = recorder?.records(method) ?? false;
  const upload = method === 'upload';
  const canChooseAudio = real && !upload && (recorder?.systemAudio ?? false);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        capture.send({
          type: 'START',
          title: title.trim() || (file && upload ? fileTitle(file) : ''),
          method,
          file: upload ? file : null,
          systemAudio: canChooseAudio && systemAudio,
        });
        // joining for real: the meeting opens in the browser while this device records
        if (real && method === 'join') window.open(url, '_blank', 'noopener,noreferrer');
        closeDialog();
        void navigate({ to: upload ? '/capture/processing' : '/capture/live' });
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
                ? 'border-action bg-action-subtle text-action hover:bg-action-subtle hover:text-action'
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
      {demo && (
        <>
          <Button
            type="button"
            onClick={() => setQuick(!quick)}
            aria-expanded={quick}
            aria-controls={quickId}
            className="my-3 w-full justify-between px-0"
          >
            Quick settings<span aria-hidden="true">{quick ? '−' : '+'}</span>
          </Button>
          {quick && (
            <div id={quickId} className="mb-4 grid grid-cols-2 gap-3">
              {QUICK_SETTINGS.map(([label, ...options]) => (
                <label className="text-sm" key={label}>
                  {label}
                  <Select className={`${field} mt-2 w-full`}>
                    {options.map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </Select>
                </label>
              ))}
            </div>
          )}
        </>
      )}
      <div className={cn('rounded-lg border border-line bg-canvas p-4', !demo && 'mt-5')}>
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
        {real
          ? upload
            ? 'The file is read and transcribed in Vietnamese on this device (PhoWhisper); nothing is uploaded. Most audio and video files work: MP3, M4A, WAV, MP4, WebM.'
            : `Records ${canChooseAudio && systemAudio ? 'your microphone and what this computer plays (the other participants)' : 'your microphone'} on this device${method === 'join' ? '; the meeting link opens in your browser' : ''}. The Vietnamese transcript (PhoWhisper) is made here after the meeting; nothing is uploaded.`
          : recorder
            ? 'This capture method is not connected yet: the session runs on sample data.'
            : 'Audio capture is not connected yet: the session runs on sample data.'}
      </p>
      <Button type="submit" variant="primary" disabled={!consent} icon="arrow" className="w-full">
        {upload ? (real ? 'Start transcribing' : 'Start processing') : 'Start recording'}
      </Button>
    </form>
  );
}
