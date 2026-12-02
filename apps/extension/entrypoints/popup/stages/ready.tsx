import { Badge, Button, Heading, Icon, Panel, Select } from '@evidra/ui';
import type { MeetingApp } from '../meeting-tab';
import type { CaptureSettings } from '../settings';

const WORKFLOWS: CaptureSettings['workflow'][] = [
  'General meeting',
  'Transcript only',
  'Product sync',
];

export function ReadyStage({
  app,
  title,
  settings,
  onWorkflow,
  onStart,
  onHelp,
}: {
  app: MeetingApp | null;
  title: string | undefined;
  settings: CaptureSettings;
  onWorkflow: (workflow: CaptureSettings['workflow']) => void;
  onStart: () => void;
  onHelp: () => void;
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
          <Badge>{app ? 'Ready to capture' : 'Waiting for a meeting'}</Badge>
        </div>
        <Heading>{app ? (title ?? app) : 'Ready when you are.'}</Heading>
        <p className="mt-2 text-sm text-secondary">
          {app
            ? 'Consent is confirmed before anything is captured.'
            : 'Open Google Meet, Zoom, or Teams'}
        </p>
      </Panel>
      <div className="my-5 space-y-3">
        <div className="flex items-center gap-3 text-sm">
          <Icon name="mic" className="text-secondary" />
          <span className="flex-1">Microphone</span>
          <Badge tone={settings.mic ? 'success' : 'neutral'}>{settings.mic ? 'On' : 'Off'}</Badge>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Icon name="panel" className="text-secondary" />
          <span className="flex-1">Tab audio</span>
          <Badge tone={settings.tabAudio ? 'success' : 'neutral'}>
            {settings.tabAudio ? 'On' : 'Off'}
          </Badge>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <Icon name="workflow" className="text-secondary" />
          <span className="flex-1">Workflow</span>
          <Select
            aria-label="Recording workflow"
            value={settings.workflow}
            onChange={(e) => onWorkflow(e.target.value as CaptureSettings['workflow'])}
            className="min-h-11 max-w-44 rounded-lg border border-line bg-surface px-2 text-sm"
          >
            {WORKFLOWS.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </Select>
        </label>
      </div>
      <Button
        variant="primary"
        className="min-h-12 w-full"
        icon={app ? 'mic' : 'meeting'}
        onClick={app ? onStart : onHelp}
      >
        {app ? 'Start recording' : 'How to get started'}
        {app && <Icon name="arrow" className="ml-auto h-4 w-4" />}
      </Button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-secondary">
        <Icon name="shield" className="h-3.5 w-3.5" />
        Private by default · Consent before capture
      </p>
    </>
  );
}
