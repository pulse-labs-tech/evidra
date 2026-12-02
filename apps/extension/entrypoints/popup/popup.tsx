// The Evidra popup: detect the meeting in the active tab → consent → record →
// process → open the workspace. Recording and processing are the shared
// capture machine from @evidra/workspace.

import { Badge, Button, Icon } from '@evidra/ui';
import { createCaptureMachine } from '@evidra/workspace';
import { useMachine } from '@xstate/react';
import { useState } from 'react';
import { browser } from 'wxt/browser';
import { useMeetingTab } from './meeting-tab';
import { useCaptureSettings } from './settings';
import { AudioHelpStage, BotStage } from './stages/audio-help';
import { PermissionStage } from './stages/permission';
import { ProcessingStage } from './stages/processing';
import { ReadyStage } from './stages/ready';
import { ConfirmStage, RecordingStage } from './stages/recording';
import { SettingsStage } from './stages/settings';

export type Stage = 'ready' | 'permission' | 'confirm' | 'audio' | 'bot' | 'settings';

const captureMachine = createCaptureMachine();
const WORKSPACE_URL = import.meta.env.WXT_WORKSPACE_URL ?? 'http://localhost:5173';
const DESKTOP_LINK = 'evidra://meeting/new?source=extension';

export const openWorkspace = (path = '/') =>
  browser.tabs.create({ url: `${WORKSPACE_URL}${path}` });
export const openDesktop = () => browser.tabs.create({ url: DESKTOP_LINK });

export function Popup() {
  const meeting = useMeetingTab();
  const { settings, update } = useCaptureSettings();
  const [snapshot, send] = useMachine(captureMachine);
  const [stage, setStage] = useState<Stage>('ready');
  const [notice, setNotice] = useState('');
  const recording = snapshot.matches('recording');
  const processing = snapshot.matches('processing') || snapshot.matches('ready');

  if (!meeting || !settings) return null;

  const body = recording ? (
    stage === 'confirm' ? (
      <ConfirmStage
        elapsed={snapshot.context.elapsed}
        onEnd={() => {
          send({ type: 'END' });
          setStage('ready');
        }}
        onContinue={() => setStage('ready')}
      />
    ) : (
      <RecordingStage
        title={snapshot.context.title}
        elapsed={snapshot.context.elapsed}
        paused={snapshot.matches({ recording: 'paused' })}
        settings={settings}
        onPause={() => send({ type: 'PAUSE' })}
        onResume={() => send({ type: 'RESUME' })}
        onBookmark={(at) => setNotice(`Bookmark saved at ${at}`)}
        onEnd={() => setStage('confirm')}
      />
    )
  ) : processing ? (
    <ProcessingStage
      progress={snapshot.context.progress}
      done={snapshot.matches('ready')}
      onOpen={() => void openWorkspace('/meetings/product')}
      onBack={() => send({ type: 'DISMISS' })}
    />
  ) : stage === 'permission' ? (
    <PermissionStage
      settings={settings}
      onStart={() =>
        send({ type: 'START', title: meeting.title ?? meeting.app ?? 'Meeting', method: 'join' })
      }
      onCancel={() => setStage('ready')}
    />
  ) : stage === 'audio' ? (
    <AudioHelpStage onBot={() => setStage('bot')} onBack={() => setStage('ready')} />
  ) : stage === 'bot' ? (
    <BotStage
      meetingUrl={meeting.url}
      onSubmit={() => {
        setNotice('Bot invitations are not connected yet. Nothing was sent.');
        setStage('ready');
      }}
      onBack={() => setStage('audio')}
    />
  ) : stage === 'settings' ? (
    <SettingsStage
      settings={settings}
      onChange={update}
      onDone={() => {
        setStage('ready');
        setNotice('Settings saved');
      }}
    />
  ) : (
    <ReadyStage
      app={meeting.app}
      title={meeting.title}
      settings={settings}
      onWorkflow={(workflow) => update({ workflow })}
      onStart={() => setStage(settings.mic || settings.tabAudio ? 'permission' : 'audio')}
      onHelp={() =>
        setNotice('Join a Google Meet, Zoom or Teams call in this browser, then open Evidra again.')
      }
    />
  );

  return (
    <section aria-label="Evidra" className="bg-surface font-sans text-ink">
      <header className="flex items-center gap-2.5 border-b border-line px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-action text-on-action">
          <Icon name="file" className="h-4 w-4" />
        </span>
        <span className="text-lg font-bold tracking-tight">evidra.</span>
        <Badge>Extension</Badge>
        <Button
          aria-label="Capture settings"
          icon="settings"
          className="ml-auto px-2"
          onClick={() => setStage(stage === 'settings' ? 'ready' : 'settings')}
          disabled={recording || processing}
        />
      </header>
      <div className="max-h-[540px] overflow-y-auto p-5">
        {body}
        {notice && (
          <div
            role="status"
            className="mt-4 flex animate-toast-in items-start gap-2 rounded-lg border border-line bg-canvas p-3 text-sm leading-6 text-secondary motion-reduce:animate-none"
          >
            <Icon name="file" className="mt-1 h-4 w-4" />
            <span className="flex-1">{notice}</span>
            <Button
              icon="close"
              aria-label="Dismiss message"
              className="-mr-2 px-1"
              onClick={() => setNotice('')}
            />
          </div>
        )}
      </div>
      <footer className="border-t border-line bg-canvas px-5 py-3">
        <Button
          icon="panel"
          className="w-full justify-start px-0"
          onClick={() => void openDesktop()}
        >
          <span className="flex-1 text-left">Open desktop app</span>
          <Icon name="arrow" className="h-4 w-4" />
        </Button>
      </footer>
    </section>
  );
}
