// Workspace keyboard shortcuts: Mod+K search, Mod+N new meeting.

import { useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useUiActions } from './ui-state';

export function useGlobalShortcuts() {
  const { openDialog } = useUiActions();
  const navigate = useNavigate();
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (e.key === 'k') openDialog({ id: 'search' });
      else if (e.key === 'n') void navigate({ to: '/capture/live' });
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [openDialog, navigate]);
}

/** True when a key press belongs to a form control rather than the page. */
export const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName) || target.isContentEditable);
