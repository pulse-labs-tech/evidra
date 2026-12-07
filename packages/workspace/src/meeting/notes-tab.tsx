// Personal notes, saved 400 ms after typing stops (and on leaving the tab); a
// passage saved from the transcript beside it shows up here at once.

import { useMessages } from '@evidra/i18n';
import { field, Heading } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { queries, useSaveNotes } from '../data/queries';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';
import { useErrorText } from '../shell/error-text';
import { useAutosavedText } from './use-autosaved-text';

export function NotesTab({ meetingId }: { meetingId: string }) {
  const t = useMessages(meetingMessages).notes;
  const errorText = useErrorText();
  const services = useServices();
  const { data: saved } = useSuspenseQuery(queries.notes(services, meetingId));
  const save = useSaveNotes(meetingId);
  const [text, setText] = useAutosavedText(saved, (value) => save.mutate(value));

  return (
    <>
      <Heading>{t.title}</Heading>
      <p className="mb-5 mt-2 text-sm text-secondary">{t.body}</p>
      <textarea
        aria-label={t.label}
        className={`${field} min-h-96 w-full py-4 text-base leading-7`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t.placeholder}
      />
      {save.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {errorText(save.error)}
        </p>
      )}
    </>
  );
}
