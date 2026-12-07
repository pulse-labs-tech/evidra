// The Evidra popup: detect the meeting in the active tab, take the consent and
// hand the recording to the desktop app (an evidra:// link carrying the title and
// URL). The extension itself records and simulates nothing.

import { useMessages } from '@evidra/i18n';
import { Badge, Logo } from '@evidra/ui';
import { useState } from 'react';
import { browser } from 'wxt/browser';
import { useMeetingTab } from './meeting-tab';
import { popupMessages } from './messages';
import { AudioStage, LaunchStage, ReadyStage } from './stages';

type Stage = 'ready' | 'audio' | 'launch';

const DESKTOP_LINK = 'evidra://meeting/new';

/** The link that opens the desktop app on this meeting (https URLs only). */
export const desktopLink = (title: string | undefined, url: string | undefined) => {
  const params = new URLSearchParams({ source: 'extension' });
  if (title) params.set('title', title.slice(0, 200));
  if (url?.startsWith('https://')) params.set('url', url);
  return `${DESKTOP_LINK}?${params}`;
};

export function Popup() {
  const t = useMessages(popupMessages);
  const meeting = useMeetingTab();
  const [stage, setStage] = useState<Stage>('ready');
  if (!meeting) return null;

  const open = () => {
    void browser.tabs.create({ url: desktopLink(meeting.title, meeting.url) });
    setStage('launch');
  };

  return (
    <section aria-label={t.label} className="bg-surface font-sans text-ink">
      <header className="flex items-center gap-2.5 border-b border-line px-5 py-4">
        <Logo />
        <Badge>{t.badge}</Badge>
      </header>
      <div className="max-h-[540px] overflow-y-auto p-5">
        {stage === 'ready' && (
          <ReadyStage
            app={meeting.app}
            url={meeting.url}
            title={meeting.title}
            onRecord={open}
            onAudio={() => setStage('audio')}
          />
        )}
        {stage === 'audio' && <AudioStage onBack={() => setStage('ready')} />}
        {stage === 'launch' && <LaunchStage onBack={() => setStage('ready')} onRetry={open} />}
      </div>
    </section>
  );
}
