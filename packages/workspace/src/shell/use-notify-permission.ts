// The system's answer to "may Evidra notify?", read where it is shown. It changes when the person
// answers the prompt, or when they change it in the browser's or the OS's settings and come back.

import { useSyncExternalStore } from 'react';
import type { NotifyPermission, SystemNotifier } from '../platform';

const never = () => () => {};

/** null: this host has no notifier at all. */
export const useNotifyPermission = (notifier: SystemNotifier | undefined) =>
  useSyncExternalStore<NotifyPermission | null>(
    notifier ? notifier.subscribe : never,
    () => notifier?.permission() ?? null,
    () => null,
  );
