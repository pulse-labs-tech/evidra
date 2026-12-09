// The two languages a meeting is transcribed in: the main one (what the engine listens for, or
// `auto`) and the second one, which words are mixed in from. Their names come from Intl in the
// language the app is in, so a speech language added to core needs no copy here.

import {
  languageName,
  type Profile,
  SPEECH_LANGUAGES,
  SubLanguageSchema,
  TranscriptLanguageSchema,
} from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { field, Select } from '@evidra/ui';
import { settingsMessages } from '../messages/settings';

export function TranscriptLanguages({
  profile,
  onChange,
}: {
  profile: Pick<Profile, 'language' | 'subLanguage'>;
  onChange: (next: Pick<Profile, 'language' | 'subLanguage'>) => void;
}) {
  const t = useMessages(settingsMessages).transcriptLanguage;
  const locale = useLocale();
  const sub = profile.subLanguage ?? 'none';

  return (
    <div className="space-y-5">
      <label className="block text-sm font-medium">
        {t.main.label}
        <Select
          className={`${field} mt-2 w-full`}
          value={profile.language}
          onChange={(e) => {
            const language = TranscriptLanguageSchema.parse(e.target.value);
            // the second language is another one: choosing it as the main one empties it
            onChange({ language, subLanguage: sub === language ? 'none' : sub });
          }}
        >
          <option value="auto">{t.auto}</option>
          {SPEECH_LANGUAGES.map((code) => (
            <option key={code} value={code}>
              {languageName(code, locale)}
            </option>
          ))}
        </Select>
        <span className="mt-2 block text-sm font-normal leading-6 text-secondary">
          {profile.language === 'auto' ? t.main.autoHint : t.main.hint}
        </span>
      </label>
      <label className="block text-sm font-medium">
        {t.sub.label}
        <Select
          className={`${field} mt-2 w-full`}
          value={sub}
          onChange={(e) =>
            onChange({
              language: profile.language,
              subLanguage: SubLanguageSchema.parse(e.target.value),
            })
          }
        >
          <option value="none">{t.sub.none}</option>
          {SPEECH_LANGUAGES.filter((code) => code !== profile.language).map((code) => (
            <option key={code} value={code}>
              {languageName(code, locale)}
            </option>
          ))}
        </Select>
        <span className="mt-2 block text-sm font-normal leading-6 text-secondary">
          {t.sub.hint}
        </span>
      </label>
    </div>
  );
}
