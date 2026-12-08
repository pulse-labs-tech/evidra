import {
  isLocale,
  LOCALE_NAMES,
  LOCALES,
  type Profile,
  TranscriptLanguageSchema,
} from '@evidra/core';
import { setLocalePreference, useLocalePreference, useMessages } from '@evidra/i18n';
import { Badge, Button, field, Heading, Input, Panel, Segmented, Select } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { SpeechModelPanel } from '../components/speech-model-panel';
import type { StorageEncryption } from '../platform';
import { queries, useSaveProfile } from '../data/queries';
import { settingsMessages } from '../messages/settings';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useTheme } from '../shell/theme';
import { type TranscriptSize, useTranscriptSize } from '../shell/transcript-size';
import { useUiActions } from '../shell/ui-state';

export const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: SettingsScreen,
});

function SettingsScreen() {
  const t = useMessages(settingsMessages);
  const services = useServices();
  const { dark, toggle } = useTheme();
  const { size, setSize } = useTranscriptSize();
  const { openDialog, notify } = useUiActions();
  const { data: saved } = useSuspenseQuery(queries.profile(services));
  const saveProfile = useSaveProfile();
  const [profile, setProfile] = useState<Profile>(saved);

  return (
    <>
      <PageTitle text={t.title} description={t.description} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-6">
          <Heading>{t.profile.title}</Heading>
          <form
            className="mt-5 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile.mutate(profile, { onSuccess: () => notify(t.profile.saved) });
            }}
          >
            <label className="block text-sm font-medium">
              {t.profile.name}
              <Input
                required
                autoComplete="name"
                className="mt-2 w-full"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </label>
            <label className="block text-sm font-medium">
              {t.profile.workspace}
              <Input
                required
                autoComplete="organization"
                className="mt-2 w-full"
                value={profile.workspace}
                onChange={(e) => setProfile({ ...profile, workspace: e.target.value })}
              />
            </label>
            {services.platform.speechModel ? (
              // on device, Evidra Voice is the only model: there is nothing to choose
              <div className="text-sm">
                <p className="font-medium">{t.transcriptLanguage.label}</p>
                <p className="mt-2 leading-6 text-secondary">
                  {t.transcriptLanguage.device(services.platform.speechModel.name)}
                </p>
              </div>
            ) : (
              <label className="block text-sm font-medium">
                {t.transcriptLanguage.label}
                <Select
                  className={`${field} mt-2 w-full`}
                  value={profile.language}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      language: TranscriptLanguageSchema.parse(e.target.value),
                    })
                  }
                >
                  {TranscriptLanguageSchema.options.map((l) => (
                    <option key={l} value={l}>
                      {t.transcriptLanguage.options[l]}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <Button type="submit" variant="primary" disabled={saveProfile.isPending}>
              {t.profile.save}
            </Button>
          </form>
        </Panel>
        <div className="space-y-5">
          {services.platform.speechModel && (
            <SpeechModelPanel model={services.platform.speechModel} />
          )}
          <Panel className="p-6">
            <Heading>{t.language.title}</Heading>
            <p className="my-3 text-sm leading-6 text-secondary">{t.language.body}</p>
            <AppLanguage />
          </Panel>
          <Panel className="p-6">
            <Heading>{t.appearance.title}</Heading>
            <p className="my-3 text-sm text-secondary">{t.appearance.theme}</p>
            <Button variant="secondary" icon={dark ? 'sun' : 'moon'} onClick={toggle}>
              {dark ? t.appearance.useLight : t.appearance.useDark}
            </Button>
            <div className="mt-5 border-t border-line pt-5">
              <p className="text-sm font-medium">{t.appearance.textSize}</p>
              <p className="mb-3 mt-1 text-sm text-secondary">{t.appearance.textSizeBody}</p>
              <div className="w-fit">
                <Segmented
                  label={t.appearance.textSize}
                  value={size}
                  onChange={(next) => setSize(next as TranscriptSize)}
                  options={[
                    { value: 'standard', label: t.appearance.standard },
                    { value: 'large', label: t.appearance.large },
                  ]}
                />
              </div>
            </div>
          </Panel>
          <Panel className="p-6">
            <Heading>{t.privacy.title}</Heading>
            <p className="my-3 text-sm leading-6 text-secondary">{t.privacy.body}</p>
            <EncryptionStatus encryption={services.platform.encryption} />
            <Button variant="secondary" onClick={() => openDialog({ id: 'reset-local-data' })}>
              {t.privacy.delete}
            </Button>
          </Panel>
        </div>
      </div>
    </>
  );
}

/** Whether what is stored here is encrypted, said as it is (web: not at all). */
function EncryptionStatus({ encryption }: { encryption: StorageEncryption | undefined }) {
  const t = useMessages(settingsMessages).privacy.encryption;
  const status =
    encryption?.state === 'encrypted'
      ? ({
          tone: 'success',
          icon: 'shield',
          label: t.encrypted,
          body: t.encryptedBody(t.keyStores[encryption.keyStore]),
        } as const)
      : encryption?.state === 'locked'
        ? ({
            tone: 'warning',
            icon: 'warning',
            label: t.locked,
            body: t.lockedBody[encryption.reason],
            detail: encryption.detail,
          } as const)
        : ({
            tone: 'warning',
            icon: 'warning',
            label: t.notEncrypted,
            body: encryption ? t.unavailableBody : t.webBody,
          } as const);
  return (
    <div className="mb-5 border-t border-line pt-5">
      <Badge tone={status.tone} icon={status.icon}>
        {status.label}
      </Badge>
      <p className="mt-2 text-sm leading-6 text-secondary">{status.body}</p>
      {'detail' in status && status.detail ? (
        <p className="mt-1 break-words font-mono text-xs leading-5 text-secondary">
          {t.detail(status.detail)}
        </p>
      ) : null}
    </div>
  );
}

/** The app's language: the system's, or one chosen here. Applies at once, no reload. */
function AppLanguage() {
  const t = useMessages(settingsMessages).language;
  const preference = useLocalePreference();
  return (
    <label className="block text-sm font-medium">
      <span className="sr-only">{t.label}</span>
      <Select
        className={`${field} w-full`}
        value={preference}
        onChange={(e) => {
          const next = e.target.value;
          if (next === 'system' || isLocale(next)) setLocalePreference(next);
        }}
      >
        <option value="system">{t.system}</option>
        {LOCALES.map((l) => (
          <option key={l} value={l} lang={l}>
            {LOCALE_NAMES[l]}
          </option>
        ))}
      </Select>
    </label>
  );
}
