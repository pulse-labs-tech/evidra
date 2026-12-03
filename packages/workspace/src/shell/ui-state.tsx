// Client-only UI state shared across the shell: the open dialog and the toast.
// Server data lives in TanStack Query, navigation in the URL; this is the rest.
//
// Actions and state are separate contexts: most components only *open* a
// dialog or *show* a toast, and the stable actions object never re-renders
// them. Only the dialog host and the toast read the state.

import { createContext, type ReactNode, use, useMemo, useState } from 'react';
import type { IntegrationId } from '@evidra/core';
import type { CaptureMethod } from '../capture/capture-machine';

export type PermissionAction =
  | { kind: 'connect'; integration: IntegrationId; name: string }
  | { kind: 'reconnect-jira' }
  | { kind: 'enable-workflow' };

export type Dialog =
  | { id: 'new-meeting'; method?: CaptureMethod; title?: string }
  | { id: 'search' }
  | { id: 'end-meeting' }
  | { id: 'share-meeting'; meetingId: string }
  | { id: 'delete-meeting'; meetingId: string; title: string }
  | { id: 'notifications' }
  | { id: 'reset-local-data' }
  | { id: 'permission'; action: PermissionAction };

type UiActions = {
  openDialog: (dialog: Dialog) => void;
  closeDialog: () => void;
  notify: (message: string) => void;
  dismissToast: () => void;
};

const ActionsContext = createContext<UiActions | null>(null);
const DialogContext = createContext<Dialog | null>(null);
const ToastContext = createContext('');

export function UiStateProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [toast, setToast] = useState('');
  // setters are stable, so this object is created once
  const actions = useMemo<UiActions>(
    () => ({
      openDialog: setDialog,
      closeDialog: () => setDialog(null),
      notify: setToast,
      dismissToast: () => setToast(''),
    }),
    [],
  );
  return (
    <ActionsContext value={actions}>
      <DialogContext value={dialog}>
        <ToastContext value={toast}>{children}</ToastContext>
      </DialogContext>
    </ActionsContext>
  );
}

export function useUiActions() {
  const actions = use(ActionsContext);
  if (!actions) throw new Error('useUiActions must be used inside <UiStateProvider>');
  return actions;
}

export const useOpenDialog = () => use(DialogContext);
export const useToastMessage = () => use(ToastContext);
