// What a new workspace starts with, said in the language in use when it is made.

import type { Profile } from '@evidra/core';
import { getMessages } from '@evidra/i18n';
import { commonMessages } from './messages/common';

/** The title stored for a meeting its owner never named. */
export const untitledMeeting = () => getMessages(commonMessages).untitledMeeting;

/** The first profile of a workspace; `name` is the account's own when the host knows it. */
export function defaultProfile(name = ''): Profile {
  const t = getMessages(commonMessages);
  // Vietnamese with English mixed in is how most meetings here are held; both are one choice away
  return {
    name: name.trim() || t.defaultName,
    workspace: t.defaultWorkspace,
    language: 'vi',
    subLanguage: 'en',
  };
}
