// Notes, as a list: one note per line, each tied to its moment. Typing a note
// and pressing Enter adds it with the time it belongs to (while recording, the
// time recorded; afterwards, where the recording is), and a bookmark adds one
// on its own. A time opens that moment in the transcript. "Edit as text" turns
// the notes into one text field (saved shortly after typing stops), for
// anything a list cannot do. Notes stay on this device with their meeting.

import { appendNote, formatTime, noteLine, parseNotes } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Button, field, Heading, Icon, Input } from '@evidra/ui';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { keys, queries, useSaveNotes } from '../data/queries';
import { captureMessages } from '../messages/capture';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';
import { useErrorText } from '../shell/error-text';
import { useAutosavedText } from './use-autosaved-text';

export function NotedPanel({
  notesKey,
  now,
  timeHint,
  onCite,
  onAdded,
}: {
  /** whose notes: a meeting's id, or the draft of the recording in progress */
  notesKey: string;
  /** the moment a new note belongs to, in seconds, read when it is added */
  now: () => number;
  /** how that moment is chosen, said under the field */
  timeHint: string;
  /** opens a moment in the transcript; omitted while there is no transcript yet */
  onCite?: (seconds: number) => void;
  /** a note was added at that moment */
  onAdded?: (seconds: number) => void;
}) {
  const t = useMessages(meetingMessages).notes;
  const bookmark = useMessages(captureMessages).live.bookmark;
  const errorText = useErrorText();
  const services = useServices();
  const client = useQueryClient();
  const { data: saved } = useSuspenseQuery(queries.notes(services, notesKey));
  const save = useSaveNotes(notesKey);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const lines = parseNotes(saved);
  const end = useRef<HTMLLIElement>(null);

  // a new note shows at the end of the list: keep it in view
  const count = lines.length;
  useEffect(() => {
    if (count) end.current?.scrollIntoView({ block: 'nearest' });
  }, [count]);

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    const seconds = Math.floor(now());
    // the newest notes, with a bookmark added a moment ago (saves set the cache first)
    const current = client.getQueryData<string>(keys.notes(notesKey)) ?? saved;
    save.mutate(appendNote(current, noteLine(seconds, text)));
    setDraft('');
    onAdded?.(seconds);
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Heading level={3} className="flex-1">
          {t.title}
        </Heading>
        <Button
          variant="ghost"
          icon={editing ? 'check' : 'edit'}
          className="-my-2 -mr-2 min-h-9 text-xs"
          onClick={() => setEditing(!editing)}
        >
          {editing ? t.done : t.editAll}
        </Button>
      </div>
      <p className="mt-1 text-xs leading-5 text-secondary">{t.body}</p>
      {editing ? (
        <NotesText key={notesKey} saved={saved} label={t.textLabel} onSave={save.mutate} />
      ) : (
        <>
          {!lines.length && <p className="mt-5 text-sm text-secondary">{t.empty}</p>}
          <ul className="mt-3 text-sm">
            {lines.map((line, i) => (
              <li
                // a line's place and words: the same note keeps its row when one is added
                key={`${i}:${line.text}`}
                ref={i === lines.length - 1 ? end : undefined}
                className="flex items-start gap-2 border-b border-line py-2 leading-6"
              >
                {line.seconds !== null &&
                  (onCite ? (
                    <Button
                      aria-label={t.open(formatTime(line.seconds))}
                      onClick={() => onCite(line.seconds!)}
                      className="-my-0.5 min-h-7 shrink-0 px-1.5 font-mono text-xs tabular-nums text-accent hover:bg-accent-subtle hover:text-accent"
                    >
                      {formatTime(line.seconds)}
                    </Button>
                  ) : (
                    <span className="shrink-0 pt-px font-mono text-xs tabular-nums leading-6 text-secondary">
                      {formatTime(line.seconds)}
                    </span>
                  ))}
                {line.text === bookmark && (
                  <Icon name="bookmark" className="mt-1 h-4 w-4 shrink-0 text-secondary" />
                )}
                <span className="min-w-0 flex-1 break-words">{line.text}</span>
              </li>
            ))}
          </ul>
          {/* the field stays at the bottom of the panel while a long list scrolls above it */}
          <div className="sticky -bottom-5 -mx-5 mt-2 bg-canvas px-5 pb-5 pt-3">
            <Input
              aria-label={t.label}
              placeholder={t.placeholder}
              enterKeyHint="done"
              maxLength={2000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  add();
                }
              }}
              className="w-full"
            />
            <p className="mt-1.5 text-xs text-secondary">{timeHint}</p>
          </div>
        </>
      )}
      {save.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {errorText(save.error)}
        </p>
      )}
    </>
  );
}

/** The notes as one text field, saved shortly after typing stops and when it closes. */
function NotesText({
  saved,
  label,
  onSave,
}: {
  saved: string;
  label: string;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useAutosavedText(saved, onSave);
  return (
    <textarea
      aria-label={label}
      autoFocus
      className={`${field} mt-4 min-h-80 w-full py-3 text-sm leading-6`}
      value={text}
      onChange={(e) => setText(e.target.value)}
    />
  );
}
