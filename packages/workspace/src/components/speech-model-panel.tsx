// Settings panel for the on-device Vietnamese model (desktop only): shows
// whether it is installed and downloads it with live progress.

import { Badge, Button, buttonClass, Heading, Panel } from '@evidra/ui';
import { Link } from '@tanstack/react-router';
import { formatMegabytes, useIsDownloading, useSpeechModel } from '../data/speech-model';
import type { SpeechModel } from '../platform';
import { DownloadProgressBar } from './download-progress';

export function SpeechModelPanel({ model }: { model: SpeechModel }) {
  const { status, download } = useSpeechModel(model);
  const downloading = useIsDownloading(model) || download.isPending;

  return (
    <Panel className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Heading>Speech recognition</Heading>
        {status?.state === 'ready' ? (
          <Badge tone="success" icon="check">
            Installed
          </Badge>
        ) : (
          <Badge tone="warning">Not installed</Badge>
        )}
      </div>
      <p className="my-3 text-sm leading-6 text-secondary">
        Vietnamese transcription runs on this computer with {model.name} (
        {formatMegabytes(model.bytes)}). Audio never leaves the device. The model is downloaded once
        and verified before use.
      </p>
      {downloading ? (
        <DownloadProgressBar model={model} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {status && status.state !== 'ready' && (
            <Button variant="secondary" onClick={() => download.mutate()}>
              {status.state === 'partial'
                ? `Resume download (${formatMegabytes(status.bytes)} of ${formatMegabytes(status.total)})`
                : 'Download model'}
            </Button>
          )}
          <Link to="/setup" className={buttonClass()}>
            Review setup
          </Link>
        </div>
      )}
      {download.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {download.error.message}
        </p>
      )}
    </Panel>
  );
}
