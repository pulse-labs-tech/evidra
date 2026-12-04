// First-run setup (desktop only): welcome → overview → downloads. Concept from
// the Evidra prototype's onboarding; the transcription model download is real
// (platform.speechModel), the summarization engine is shown as not available
// because AI is not connected yet. Finishing or setting it aside is remembered.

import { Badge, Button, buttonClass, cn, type Glyph, Heading, Icon, Panel } from '@evidra/ui';
import {
  createRoute,
  Link,
  redirect,
  stripSearchParams,
  useNavigate,
} from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { DownloadProgressBar } from '../components/download-progress';
import { formatMegabytes, useIsDownloading, useSpeechModel } from '../data/speech-model';
import type { SpeechModel } from '../platform';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { markSetupDone } from '../shell/setup-state';

const StepSchema = z.enum(['welcome', 'overview', 'downloads']);

export const setupRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/setup',
  validateSearch: z.object({ step: StepSchema.default('welcome').catch('welcome') }),
  search: { middlewares: [stripSearchParams({ step: 'welcome' })] },
  // setup only exists where there is a model to download (the desktop app)
  beforeLoad: ({ context }) => {
    if (!context.services.platform.speechModel) throw redirect({ to: '/' });
  },
  component: SetupScreen,
});

function SetupScreen() {
  const { speechModel } = useServices().platform;
  return speechModel ? <Setup model={speechModel} /> : null;
}

function Setup({ model }: { model: SpeechModel }) {
  const { step } = setupRoute.useSearch();
  const navigate = useNavigate();
  const { status, download } = useSpeechModel(model);
  const downloading = useIsDownloading(model) || download.isPending;
  const ready = status?.state === 'ready';

  // "Let's go" starts the download (the overview names it and its size) and
  // moves on to watch it; an installed model needs no download
  const begin = () => {
    if (status && status.state !== 'ready' && !downloading) download.mutate();
    void navigate({ to: '/setup', search: { step: 'downloads' } });
  };
  const finish = () => {
    markSetupDone();
    void navigate({ to: '/' });
  };

  return (
    <div className="mx-auto max-w-lg px-5 pb-16 pt-12 text-center sm:pt-16">
      {step !== 'welcome' && <Stepper current={step === 'overview' ? 2 : 3} />}
      <Heading level={1} className="text-[32px] leading-10">
        {step === 'welcome'
          ? 'Welcome to Evidra'
          : step === 'overview'
            ? 'Set up Evidra'
            : 'Getting things ready'}
      </Heading>
      <p className="mx-auto mt-3 max-w-md text-base leading-7 text-secondary">
        {step === 'welcome'
          ? 'Record, transcribe and review conversations. Speech recognition runs on this computer.'
          : step === 'overview'
            ? 'Evidra turns conversations into notes with a transcription engine and a summarization engine.'
            : 'You can start using Evidra once the transcription engine is ready.'}
      </p>

      {step === 'welcome' && (
        <>
          <div className="mx-auto mb-10 mt-5 h-px w-16 bg-line-strong" />
          <Panel className="space-y-6 p-6 text-left">
            {POINTS.map(([icon, text]) => (
              <div key={text} className="flex items-center gap-3 text-sm">
                <span className="rounded-full bg-subtle p-1 text-secondary">
                  <Icon name={icon} className="h-4 w-4" />
                </span>
                {text}
              </div>
            ))}
          </Panel>
          <Link
            to="/setup"
            search={{ step: 'overview' }}
            className={cn(buttonClass('primary'), 'mx-auto mt-10 flex min-h-12 w-full max-w-xs')}
          >
            Get started
          </Link>
          <p className="mt-3 text-xs text-secondary">
            One download of {formatMegabytes(model.bytes)}, once
          </p>
        </>
      )}

      {step === 'overview' && (
        <>
          <Panel className="mt-6 divide-y divide-line px-6 text-left">
            <EngineRow
              step="Step 1"
              icon="mic"
              title="Download Transcription Engine"
              detail={`${model.name} · ${formatMegabytes(model.bytes)}`}
            />
            <EngineRow
              step="Step 2"
              icon="summary"
              title="Summarization Engine"
              detail="Not available yet · AI summaries are not connected"
            />
          </Panel>
          <p className="mt-4 text-sm leading-6 text-secondary">
            The transcription model is downloaded once, verified before use, and picks up where it
            stopped if the download is interrupted.
          </p>
          <Button
            variant="primary"
            className="mx-auto mt-8 flex min-h-12 w-full max-w-xs"
            onClick={begin}
          >
            {ready ? 'Continue' : 'Let’s go'}
            <Icon name="arrow" className="h-4 w-4" />
          </Button>
          <Link to="/setup" search={{ step: 'welcome' }} className={cn(buttonClass(), 'mt-3')}>
            Back
          </Link>
        </>
      )}

      {step === 'downloads' && (
        <>
          <div className="mt-6 space-y-4 text-left">
            <EngineCard
              icon="mic"
              title="Transcription engine"
              detail={`${formatMegabytes(model.bytes)} · ${model.name}`}
              badge={
                ready ? (
                  <Badge tone="success" icon="check">
                    Ready
                  </Badge>
                ) : downloading ? (
                  <Badge icon="clock">Downloading</Badge>
                ) : status ? (
                  <Badge tone="warning">Not installed</Badge>
                ) : null
              }
            >
              {ready ? (
                <p className="text-sm text-secondary">Installed and ready to transcribe.</p>
              ) : downloading ? (
                <DownloadProgressBar model={model} />
              ) : status ? (
                <Button variant="secondary" onClick={() => download.mutate()}>
                  {status.state === 'partial'
                    ? `Resume download (${formatMegabytes(status.bytes)} of ${formatMegabytes(status.total)})`
                    : 'Download model'}
                </Button>
              ) : null}
              {download.error && (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {download.error.message}
                </p>
              )}
            </EngineCard>
            <EngineCard
              icon="summary"
              title="Summarization engine"
              detail="AI summaries are not connected yet"
              badge={<Badge>Not available yet</Badge>}
            />
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-lg bg-subtle p-4 text-left">
            <Icon name="shield" className="mt-1 shrink-0 text-secondary" />
            <div>
              <p className="text-sm font-medium">Audio stays on this computer</p>
              <p className="mt-1 text-sm leading-6 text-secondary">
                If you close Evidra, the download resumes from where it stopped.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            disabled={!ready}
            aria-describedby={ready ? undefined : 'setup-continue-hint'}
            className="mx-auto mt-6 flex min-h-12 w-full max-w-xs"
            onClick={finish}
          >
            Continue
            <Icon name="arrow" className="h-4 w-4" />
          </Button>
          {!ready && (
            <p id="setup-continue-hint" className="mt-2 text-xs text-secondary">
              Continue unlocks when the transcription engine is ready.
            </p>
          )}
          <Button className="mt-3" onClick={finish}>
            Set up later
          </Button>
        </>
      )}

      <p className="mt-10 flex items-center justify-center gap-1.5 text-xs text-secondary">
        <Icon name="shield" className="h-3.5 w-3.5" />
        AI summaries are not connected yet. Meetings hold only what you record or upload.
      </p>
    </div>
  );
}

const POINTS: [Glyph, string][] = [
  ['shield', 'Audio stays on this computer'],
  ['mic', 'Vietnamese speech recognition, run locally'],
  ['file', 'A calm, local-first workspace'],
];

/** Steps 2 and 3 of 3 (the welcome is step 1): done, current, then upcoming. */
function Stepper({ current }: { current: 2 | 3 }) {
  return (
    <ol
      aria-label={`Setup step ${current} of 3`}
      className="mb-10 flex items-center justify-center"
    >
      {[1, 2, 3].map((n) => {
        const done = n < current;
        return (
          <li
            key={n}
            aria-current={n === current ? 'step' : undefined}
            className="flex items-center"
          >
            <span
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full text-sm font-medium',
                done
                  ? 'bg-success-subtle text-success'
                  : n === current
                    ? 'bg-action text-on-action'
                    : 'bg-subtle text-secondary',
              )}
            >
              {/* done → check; otherwise the step's own glyph (the model comes down) */}
              <Icon
                name={done ? 'check' : n === 2 ? 'summary' : 'upload'}
                className={cn('h-4 w-4', !done && n === 3 && 'rotate-180')}
              />
              <span className="sr-only">{done ? `Step ${n} done` : `Step ${n}`}</span>
            </span>
            {n < 3 && (
              <span
                aria-hidden="true"
                className={cn('mx-2 h-px w-7', done ? 'bg-success' : 'bg-line-strong')}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function EngineRow({
  step,
  icon,
  title,
  detail,
}: {
  step: string;
  icon: Glyph;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex gap-3 py-6">
      <span className="w-12 shrink-0 text-sm font-semibold">{step}</span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1.5 text-sm text-secondary">{detail}</p>
      </div>
      <Icon name={icon} className="shrink-0 text-secondary" />
    </div>
  );
}

function EngineCard({
  icon,
  title,
  detail,
  badge,
  children,
}: {
  icon: Glyph;
  title: string;
  detail: string;
  badge: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Panel className="p-5">
      <div className="flex items-center gap-3">
        <span className="rounded-full bg-subtle p-3 text-secondary">
          <Icon name={icon} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{title}</p>
          <p className="mt-1 text-xs text-secondary">{detail}</p>
        </div>
        {badge}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </Panel>
  );
}
