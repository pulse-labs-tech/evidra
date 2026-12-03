// The Evidra popup: tell the user which meeting is open in this tab and hand
// the recording to the desktop app. A browser extension cannot capture audio
// or transcribe it on the device, so nothing is recorded or simulated here.

import { Badge, Button, Heading, Icon, Panel } from '@evidra/ui';
import { browser } from 'wxt/browser';
import { useMeetingTab } from './meeting-tab';

const DESKTOP_LINK = 'evidra://meeting/new?source=extension';

export const openDesktop = () => browser.tabs.create({ url: DESKTOP_LINK });

export function Popup() {
  const meeting = useMeetingTab();
  if (!meeting) return null;
  const { app, title } = meeting;

  return (
    <section aria-label="Evidra" className="bg-surface font-sans text-ink">
      <header className="flex items-center gap-2.5 border-b border-line px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-action text-on-action">
          <Icon name="file" className="h-4 w-4" />
        </span>
        <span className="text-lg font-bold tracking-tight">evidra.</span>
        <Badge>Extension</Badge>
      </header>
      <div className="p-5">
        <div
          className={`mb-4 flex items-center gap-2 text-xs font-medium ${app ? 'text-success' : 'text-secondary'}`}
        >
          <Icon name={app ? 'check' : 'search'} className="h-4 w-4" />
          {app ? `${app} detected` : 'No supported meeting in this tab'}
        </div>
        <Panel className="bg-canvas p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="rounded-lg border border-line bg-surface p-2 text-success">
              <Icon name="meeting" />
            </span>
            <Badge>{app ? 'Open in the desktop app' : 'Waiting for a meeting'}</Badge>
          </div>
          <Heading>{app ? (title ?? app) : 'Ready when you are.'}</Heading>
          <p className="mt-2 text-sm leading-6 text-secondary">
            {app
              ? 'Recording and the Vietnamese transcript happen in the Evidra desktop app, on your computer. Nothing is captured in the browser.'
              : 'Join a Google Meet, Zoom or Teams call in this browser, then open Evidra again.'}
          </p>
        </Panel>
        <Button
          variant="primary"
          className="mt-5 min-h-12 w-full"
          icon="panel"
          onClick={() => void openDesktop()}
        >
          Open desktop app
          <Icon name="arrow" className="ml-auto h-4 w-4" />
        </Button>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-secondary">
          <Icon name="shield" className="h-3.5 w-3.5" />
          Private by default · Nothing leaves your computer
        </p>
      </div>
    </section>
  );
}
