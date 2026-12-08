// Settings panel for the on-device Vietnamese model (desktop only): shows
// whether it is installed and downloads it with live progress.

import { useMessages } from '@evidra/i18n';
import { Badge, Button, buttonClass, Heading, Panel } from '@evidra/ui';
import { Link } from '@tanstack/react-router';
import { formatMegabytes, useIsDownloading, useSpeechModel } from '../data/speech-model';
import { settingsMessages } from '../messages/settings';
import type { SpeechModel } from '../platform';
import { useErrorText } from '../shell/error-text';
import { DownloadProgressBar } from './download-progress';

export function SpeechModelPanel({ model }: { model: SpeechModel }) {
  const t = useMessages(settingsMessages).model;
  const errorText = useErrorText();
  const { status, download } = useSpeechModel(model);
  const downloading = useIsDownloading(model) || download.isPending;

  return (
    <Panel className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading>{t.title}</Heading>
        {status?.state === 'ready' ? (
          <Badge tone="success" icon="check">
            {t.installed}
          </Badge>
        ) : (
          <Badge tone="warning">{t.notInstalled}</Badge>
        )}
      </div>
      <p className="my-3 text-sm leading-6 text-secondary">
        {t.body(model.name, formatMegabytes(model.bytes))}
      </p>
      <p className="mb-4 text-xs leading-5 text-secondary">{t.credit}</p>
      {downloading ? (
        <DownloadProgressBar model={model} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {status && status.state !== 'ready' && (
            <Button variant="secondary" onClick={() => download.mutate()}>
              {status.state === 'partial'
                ? t.resume(formatMegabytes(status.bytes), formatMegabytes(status.total))
                : t.download}
            </Button>
          )}
          <Link to="/setup" className={buttonClass()}>
            {t.review}
          </Link>
        </div>
      )}
      {download.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {errorText(download.error)}
        </p>
      )}
    </Panel>
  );
}
