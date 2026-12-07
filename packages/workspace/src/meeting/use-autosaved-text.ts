// A text field saved shortly after typing stops (and when it unmounts), that
// also takes in changes made elsewhere: "Save to notes" in the transcript appends
// to the notes while the Notes tab is open beside it. Without that, the field
// kept its old text and its next save wrote the appended line away.

import { useEffect, useEffectEvent, useRef, useState } from 'react';

export function useAutosavedText(saved: string, save: (text: string) => void, delay = 400) {
  const [text, setText] = useState(saved);
  // the stored text this field last took in
  const [base, setBase] = useState(saved);
  const unsaved = useRef<string | null>(null);

  // the stored text changed outside this field (adjusted during render): an
  // append is added to what is being typed, anything else replaces an untouched field
  if (saved !== base) {
    setBase(saved);
    if (text === base) setText(saved);
    else if (saved.startsWith(base)) setText(text + saved.slice(base.length));
  }

  const persist = useEffectEvent((value: string) => {
    unsaved.current = null;
    save(value);
  });

  useEffect(() => {
    if (text === saved) {
      unsaved.current = null;
      return;
    }
    unsaved.current = text;
    const timer = setTimeout(() => persist(text), delay);
    return () => clearTimeout(timer);
  }, [text, saved, delay]);

  // flush an edit still waiting on the delay when the field goes away
  useEffect(
    () => () => {
      if (unsaved.current !== null) persist(unsaved.current);
    },
    [],
  );

  return [text, setText] as const;
}
