// Offers the web demo's sample meeting. The rules live with the logic in
// `@evidra/core` (`seedSampleMeeting`); this adds the words, in the language in use now.

import { type KeyValueStorage, seedSampleMeeting, type WorkspaceRepository } from '@evidra/core';
import { getMessages } from '@evidra/i18n';
import { sampleMessages } from './messages/sample';

/** Call once in the browser app, before the first render. Never call it on desktop. */
export function offerSampleMeeting(repository: WorkspaceRepository, storage: KeyValueStorage) {
  const t = getMessages(sampleMessages);
  return seedSampleMeeting(repository, storage, {
    title: t.title,
    transcript: Object.values(t.transcript),
  });
}
