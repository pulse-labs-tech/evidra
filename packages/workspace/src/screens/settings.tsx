import { type Profile, TranscriptLanguageSchema, type TranscriptLanguage } from '@evidra/core';
import { Button, field, Heading, Input, Panel, Segmented, Select } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { SpeechModelPanel } from '../components/speech-model-panel';
import { queries, useSaveProfile } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';
import { useTheme } from '../shell/theme';
import { type TranscriptSize, useTranscriptSize } from '../shell/transcript-size';
import { useUiActions } from '../shell/ui-state';

const LANGUAGES: Record<TranscriptLanguage, string> = {
  auto: 'Auto detect',
  vi: 'Tiếng Việt',
  en: 'English',
};

export const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: SettingsScreen,
});

function SettingsScreen() {
  const services = useServices();
  const { dark, toggle } = useTheme();
  const { size, setSize } = useTranscriptSize();
  const { openDialog, notify } = useUiActions();
  const { data: saved } = useSuspenseQuery(queries.profile(services));
  const saveProfile = useSaveProfile();
  const [profile, setProfile] = useState<Profile>(saved);

  return (
    <>
      <PageTitle
        text="Settings"
        description="Your workspace, recording preferences, and privacy."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="p-6">
          <Heading>Profile & workspace</Heading>
          <form
            className="mt-5 space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile.mutate(profile, { onSuccess: () => notify('Preferences saved') });
            }}
          >
            <label className="block text-sm font-medium">
              Full name
              <Input
                required
                autoComplete="name"
                className="mt-2 w-full"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </label>
            <label className="block text-sm font-medium">
              Workspace name
              <Input
                required
                autoComplete="organization"
                className="mt-2 w-full"
                value={profile.workspace}
                onChange={(e) => setProfile({ ...profile, workspace: e.target.value })}
              />
            </label>
            {services.platform.speechModel ? (
              // on device, PhoWhisper is the only model: there is nothing to choose
              <div className="text-sm">
                <p className="font-medium">Transcript language</p>
                <p className="mt-2 leading-6 text-secondary">
                  Tiếng Việt. {services.platform.speechModel.name} recognizes Vietnamese only;
                  English words in a Vietnamese meeting may come out wrong.
                </p>
              </div>
            ) : (
              <label className="block text-sm font-medium">
                Transcript language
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
                      {LANGUAGES[l]}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <Button type="submit" variant="primary" disabled={saveProfile.isPending}>
              Save preferences
            </Button>
          </form>
        </Panel>
        <div className="space-y-5">
          {services.platform.speechModel && (
            <SpeechModelPanel model={services.platform.speechModel} />
          )}
          <Panel className="p-6">
            <Heading>Appearance</Heading>
            <p className="my-3 text-sm text-secondary">
              Follows your system theme until you choose one here.
            </p>
            <Button variant="secondary" icon={dark ? 'sun' : 'moon'} onClick={toggle}>
              Use {dark ? 'light' : 'dark'} theme
            </Button>
            <div className="mt-5 border-t border-line pt-5">
              <p className="text-sm font-medium">Transcript text size</p>
              <p className="mb-3 mt-1 text-sm text-secondary">
                Applies to live and saved transcripts on this device.
              </p>
              <div className="w-fit">
                <Segmented
                  label="Transcript text size"
                  value={size}
                  onChange={(next) => setSize(next as TranscriptSize)}
                  options={[
                    { value: 'standard', label: 'Standard' },
                    { value: 'large', label: 'Large' },
                  ]}
                />
              </div>
            </div>
          </Panel>
          <Panel className="p-6">
            <Heading>Privacy & storage</Heading>
            <p className="my-3 text-sm leading-6 text-secondary">
              {services.platform.demo
                ? 'Notes, summary edits, and action items are stored on this device and are not synced to other devices.'
                : 'Meetings, recordings, transcripts and notes are stored on this device only. Nothing is synced or uploaded.'}
            </p>
            <Button variant="secondary" onClick={() => openDialog({ id: 'reset-local-data' })}>
              {services.platform.demo ? 'Reset local data' : 'Delete all meetings'}
            </Button>
          </Panel>
        </div>
      </div>
    </>
  );
}
