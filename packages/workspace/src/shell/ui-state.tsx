// Client-only UI state shared across the shell: the open dialog and the toast.
// Server data lives in TanStack Query, navigation in the URL; this is the rest.

import { createContext, type ReactNode, use, useMemo, useState } from 'react';
import type { CaptureMethod } from '../capture/capture-machine';

export type PermissionAction =
  | { kind: 'connect'; integration: import('@evidra/core').IntegrationId; name: string }
  | { kind: 'reconnect-jira' }
  | { kind: 'enable-workflow' };

export type Dialog =
  | { id: 'new-meeting'; method?: CaptureMethod; title?: string }
  | { id: 'search' }
  | { id: 'end-meeting' }
  | { id: 'share-meeting'; meetingId: string }
  | { id: 'notifications' }
  | { id: 'reset-local-data' }
  | { id: 'permission'; action: PermissionAction };

type UiState = {
  dialog: Dialog | null;
  openDialog: (dialog: Dialog) => void;
  closeDialog: () => void;
  toast: string;
  notify: (message: string) => void;
  dismissToast: () => void;
};

const UiStateContext = createContext<UiState | null>(null);

export function UiStateProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState('');
  const value = useMemo<UiState>(
    () => ({
      dialog,
      openDialog: setDialog,
      closeDialog: () => setDialog(null),
      toast,
      notify: setToast,
      dismissToast: () => setToast(''),
    }),
    [dialog, toast],
  );
  return <UiStateContext value={value}>{children}</UiStateContext>;
}

export function useUiState() {
  const state = use(UiStateContext);
  if (!state) throw new Error('useUiState must be used inside <UiStateProvider>');
  return state;
}
