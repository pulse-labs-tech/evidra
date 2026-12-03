// The Evidra popup: detect the meeting in the active tab → consent → hand the
// recording to the desktop app (an evidra:// link carrying the title and URL).
// The extension itself records and simulates nothing.

import { Badge, Icon } from '@evidra/ui';
import { useState } from 'react';
import { browser } from 'wxt/browser';
import { useMeetingTab } from './meeting-tab';
import { AudioStage, ConsentStage, LaunchStage, ReadyStage } from './stages';

type Stage = 'ready' | 'consent' | 'audio' | 'launch';

const DESKTOP_LINK = 'evidra://meeting/new';

/** The link that opens the desktop app on this meeting (https URLs only). */
export const desktopLink = (title: string | undefined, url: string | undefined) => {
  const params = new URLSearchParams({ source: 'extension' });
  if (title) params.set('title', title.slice(0, 200));
  if (url?.startsWith('https://')) params.set('url', url);
  return `${DESKTOP_LINK}?${params}`;
};

export function Popup() {
  const meeting = useMeetingTab();
  const [stage, setStage] = useState<Stage>('ready');
  const [notice, setNotice] = useState('');
  if (!meeting) return null;

  const open = () => {
    void browser.tabs.create({ url: desktopLink(meeting.title, meeting.url) });
    setStage('launch');
  };

  return (
    <section aria-label="Evidra" className="bg-surface font-sans text-ink">
      <header className="flex items-center gap-2.5 border-b border-line px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-action text-on-action">
          <Icon name="file" className="h-4 w-4" />
        </span>
        <span className="text-lg font-bold tracking-tight">evidra.</span>
        <Badge>Extension</Badge>
      </header>
      <div className="max-h-[540px] overflow-y-auto p-5">
        {stage === 'ready' && (
          <ReadyStage
            app={meeting.app}
            title={meeting.title}
            onStart={() => setStage('consent')}
            onHelp={() =>
              setNotice(
                'Join a Google Meet, Zoom or Teams call in this browser, then open Evidra again.',
              )
            }
            onAudio={() => setStage('audio')}
          />
        )}
        {stage === 'consent' && (
          <ConsentStage app={meeting.app} onConfirm={open} onBack={() => setStage('ready')} />
        )}
        {stage === 'audio' && <AudioStage onBack={() => setStage('ready')} />}
        {stage === 'launch' && <LaunchStage onBack={() => setStage('ready')} onRetry={open} />}
        {notice && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-canvas p-3 text-sm leading-6 text-secondary"
          >
            <Icon name="file" className="mt-1 h-4 w-4" />
            <span className="flex-1">{notice}</span>
          </div>
        )}
      </div>
    </section>
  );
}
