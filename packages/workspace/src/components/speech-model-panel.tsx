// Settings panel for the on-device Vietnamese model (desktop only): shows
// whether it is installed and downloads it with live progress.

import { Badge, Button, Heading, Panel } from '@evidra/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { SpeechModel } from '../platform';

const mb = (bytes: number) => `${Math.round(bytes / 1_048_576)} MB`;

/** Install state of the model (shared with Home's reminder). */
export const speechModelQuery = (model: SpeechModel) => ({
  queryKey: ['speech-model', model.name],
  queryFn: () => model.status(),
});

export function SpeechModelPanel({ model }: { model: SpeechModel }) {
  const client = useQueryClient();
  const key = speechModelQuery(model).queryKey;
  const { data: status } = useQuery(speechModelQuery(model));
  const [progress, setProgress] = useState<{ received: number; total: number } | null>(null);
  const download = useMutation({
    mutationFn: () => model.download((received, total) => setProgress({ received, total })),
    onSuccess: (next) => client.setQueryData(key, next),
    onSettled: () => setProgress(null),
  });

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
        Vietnamese transcription runs on this computer with {model.name} ({mb(model.bytes)}). Audio
        never leaves the device. The model is downloaded once and verified before use.
      </p>
      {progress ? (
        <>
          <progress
            aria-label="Model download"
            value={progress.received}
            max={progress.total}
            className="h-2 w-full"
          />
          <p className="mt-2 text-right font-mono text-xs text-secondary">
            {mb(progress.received)} / {mb(progress.total)}
          </p>
        </>
      ) : status?.state !== 'ready' ? (
        <Button variant="secondary" onClick={() => download.mutate()} disabled={download.isPending}>
          {status?.state === 'partial'
            ? `Resume download (${mb(status.bytes)} of ${mb(status.total)})`
            : 'Download model'}
        </Button>
      ) : null}
      {download.error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {download.error.message}
        </p>
      )}
    </Panel>
  );
}
