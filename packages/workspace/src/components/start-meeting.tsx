// Home's ways to start: record or upload where this device can (desktop), the
// download where it cannot (web); and, on desktop, the one thing that blocks a
// first transcript: a speech model that is not downloaded yet.

import { desktopDownload, detectDesktopOs } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { buttonClass, chevronNudge, cn, Icon } from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { speechModelQuery } from '../data/speech-model';
import { homeMessages } from '../messages/home';
import type { SpeechModel } from '../platform';
import { useServices } from '../services';

export function StartActions() {
  const t = useMessages(homeMessages);
  const locale = useLocale();
  const { recorder } = useServices().platform;
  if (!recorder) {
    const download = desktopDownload(
      detectDesktopOs(navigator.userAgent, navigator.maxTouchPoints),
      locale,
    );
    return (
      <a
        href={download.url}
        rel="noreferrer"
        className={buttonClass('primary')}
        title={t.start.downloadTitle(download.requirements)}
      >
        <Icon name="download" />
        {t.start.download(download.label)}
      </a>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link to="/capture/live" className={buttonClass('primary')}>
        <Icon name="mic" />
        {t.record}
      </Link>
      <Link to="/capture/live" search={{ mode: 'upload' }} className={buttonClass('secondary')}>
        <Icon name="upload" />
        {t.start.upload}
      </Link>
    </div>
  );
}

/** Shown only while the speech model is missing: without it nothing can be transcribed. */
export function SpeechModelReminder() {
  const { speechModel } = useServices().platform;
  return speechModel ? <Reminder model={speechModel} /> : null;
}

function Reminder({ model }: { model: SpeechModel }) {
  const t = useMessages(homeMessages).start;
  const { data: status } = useQuery(speechModelQuery(model));
  if (!status || status.state === 'ready') return null;
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning-subtle py-2 pl-4 pr-2 text-sm text-warning">
      <span className="flex items-center gap-2">
        <Icon name="warning" className="h-4 w-4" />
        {t.speechModel}
      </span>
      <Link to="/settings" className={cn(buttonClass(), 'group text-ink hover:bg-surface/60')}>
        {t.openSettings}
        <Icon name="arrow" className={chevronNudge} />
      </Link>
    </div>
  );
}
