// What starting a meeting shows where nothing can be recorded (the browser):
// capture happens on the computer, so the way to the desktop app for this one.

import { DESKTOP_LATEST_URL, desktopDownload, detectDesktopOs } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { buttonClass, cn, Icon } from '@evidra/ui';
import { captureMessages } from '../messages/capture';

const linkClass =
  'underline underline-offset-2 hover:text-ink focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus';

export function DesktopNeeded() {
  const t = useMessages(captureMessages).setup;
  const locale = useLocale();
  const download = desktopDownload(
    detectDesktopOs(navigator.userAgent, navigator.maxTouchPoints),
    locale,
  );
  return (
    <div className="mx-auto max-w-md py-10">
      <h1 className="text-2xl font-semibold tracking-[-0.03em]">{t.title}</h1>
      <p className="mt-4 text-sm leading-6">{t.needsApp}</p>
      <p className="mt-3 text-sm leading-6 text-secondary">{t.browserNote}</p>
      <a
        href={download.url}
        rel="noreferrer"
        className={cn(buttonClass('primary'), 'mt-6 min-h-12 w-full')}
      >
        <Icon name="download" />
        {t.download(download.label)}
      </a>
      <p className="mt-2 text-center text-xs leading-5 text-secondary">
        {t.newest(download.requirements)}
      </p>
      <p className="mt-3 rounded-lg bg-subtle px-3 py-2 text-xs leading-5 text-secondary">
        {download.steps}
      </p>
      <p className="mt-3 text-center text-xs leading-5 text-secondary">
        {download.others.map((file) => (
          <span key={file.url}>
            <a href={file.url} rel="noreferrer" className={linkClass}>
              {file.label}
            </a>
            {' · '}
          </span>
        ))}
        <a href={DESKTOP_LATEST_URL} target="_blank" rel="noreferrer" className={linkClass}>
          {t.otherSystems}
        </a>
      </p>
    </div>
  );
}
