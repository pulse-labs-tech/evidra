// How the transcript is said to be made, from what the person chose in Settings: "in Vietnamese",
// or, when no main language is chosen, "in every language spoken". Copy that names the language
// reads this instead of saying one: the engine does not always transcribe in Vietnamese.

import { languageName, type TranscriptLanguage } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { useSuspenseQuery } from '@tanstack/react-query';
import { queries } from '../data/queries';
import { settingsMessages } from '../messages/settings';
import { useServices } from '../services';

/** The main language of meetings: a Whisper code, or `auto` when none is chosen. */
export function useMainLanguage(): TranscriptLanguage {
  const services = useServices();
  return useSuspenseQuery(queries.profile(services)).data.language;
}

/** "in Vietnamese" / "bằng tiếng Việt", or the phrase for no main language. */
export function useSpokenIn(): string {
  const language = useMainLanguage();
  const locale = useLocale();
  const t = useMessages(settingsMessages).transcriptLanguage;
  return language === 'auto' ? t.spokenInAny : t.spokenIn(languageName(language, locale));
}
