// Personal notes, saved 400 ms after typing stops (and on leaving the tab).

import { field, Heading } from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { queries, useSaveNotes } from '../data/queries';
import { useServices } from '../services';

export function NotesTab({ meetingId }: { meetingId: string }) {
  const services = useServices();
  const { data: saved } = useSuspenseQuery(queries.notes(services, meetingId));
  const save = useSaveNotes(meetingId);
  const [text, setText] = useState(saved);
  const unsaved = useRef<string | null>(null);
  const persist = useEffectEvent((value: string) => {
    unsaved.current = null;
    save.mutate(value);
  });

  useEffect(() => {
    if (text === saved) return;
    unsaved.current = text;
    const timer = setTimeout(() => persist(text), 400);
    return () => clearTimeout(timer);
  }, [text, saved]);

  // flush an edit still waiting on the debounce when the tab unmounts
  useEffect(
    () => () => {
      if (unsaved.current !== null) persist(unsaved.current);
    },
    [],
  );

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
    </>
  );
}
