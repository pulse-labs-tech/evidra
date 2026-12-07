// Personal notes, saved 400 ms after typing stops (and on leaving the tab); a
// passage saved from the transcript beside it shows up here at once.

import { field, Heading } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { queries, useSaveNotes } from '../data/queries';
import { useServices } from '../services';
import { useAutosavedText } from './use-autosaved-text';

export function NotesTab({ meetingId }: { meetingId: string }) {
  const services = useServices();
  const { data: saved } = useSuspenseQuery(queries.notes(services, meetingId));
  const save = useSaveNotes(meetingId);
  const [text, setText] = useAutosavedText(saved, (value) => save.mutate(value));

  return (
    <>
      <Heading>Personal notes</Heading>
      <p className="mb-5 mt-2 text-sm text-secondary">
        Saved automatically on this device. Not shared with other members.
      </p>
      <textarea
        aria-label="Personal meeting notes"
        className={`${field} min-h-96 w-full py-4 text-base leading-7`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Add context, thoughts, or a source bookmark…"
      />
      {save.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {save.error.message}
        </p>
      )}
    </>
  );
}
