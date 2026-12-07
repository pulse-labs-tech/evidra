// The two cards on the right of Home. Performance has nothing to measure yet
// and says so. The speech engine is what Evidra really runs on this device, so
// its state is shown the way an agent's health would be: one word, then facts.

import { useMessages } from '@evidra/i18n';
import { cn, Heading, Panel } from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { formatMegabytes, speechModelQuery } from '../data/speech-model';
import type { SpeechModel } from '../platform';
import { homeMessages } from '../messages/home';
import { useServices } from '../services';

export function PerformanceCard({ className }: { className?: string }) {
  const t = useMessages(homeMessages).performance;
  return (
    <Panel className={cn('p-5 sm:p-6', className)}>
      <Heading level={2}>{t.title}</Heading>
      <p className="mt-3 text-sm leading-6 text-secondary">{t.body}</p>
    </Panel>
  );
}

export function SpeechEngineCard({ className }: { className?: string }) {
  const t = useMessages(homeMessages).health;
  const { speechModel } = useServices().platform;
  return (
    <Panel className={cn('p-5 sm:p-6', className)}>
      <Heading level={2}>{t.title}</Heading>
      {speechModel ? (
        <Engine model={speechModel} />
      ) : (
        <>
          <p className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-secondary">
            {t.browser}
          </p>
          <p className="mt-3 text-sm leading-6 text-secondary">{t.browserBody}</p>
        </>
      )}
    </Panel>
  );
}

function Engine({ model }: { model: SpeechModel }) {
  const t = useMessages(homeMessages).health;
  const { data: status } = useQuery(speechModelQuery(model));
  const state = status?.state;
  return (
    <>
      <p
        className={cn(
          'mt-4 min-h-9 text-3xl font-semibold tracking-[-0.03em]',
          state === 'ready' ? 'text-success' : state ? 'text-warning' : 'text-secondary',
        )}
      >
        {state === 'ready' ? t.ready : state === 'partial' ? t.partial : state ? t.missing : ''}
      </p>
      <dl className="mt-4 divide-y divide-line border-t border-line text-sm">
        <Row label={t.model} value={model.name} />
        <Row label={t.where} value={t.onDevice} />
        <Row label={t.size} value={formatMegabytes(model.bytes)} />
      </dl>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-secondary">{label}</dt>
      <dd className="min-w-0 truncate font-medium tabular-nums">{value}</dd>
    </div>
  );
}
