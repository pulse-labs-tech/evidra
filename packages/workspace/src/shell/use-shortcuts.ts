// Workspace keyboard shortcuts: Mod+K search, Mod+N new meeting.

import { useEffect } from 'react';
import { useUiActions } from './ui-state';

export function useGlobalShortcuts() {
  const { openDialog } = useUiActions();
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (e.key === 'k') openDialog({ id: 'search' });
      else if (e.key === 'n') openDialog({ id: 'new-meeting' });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [openDialog]);
}

/** True when a key press belongs to a form control rather than the page. */
export const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName) || target.isContentEditable);
