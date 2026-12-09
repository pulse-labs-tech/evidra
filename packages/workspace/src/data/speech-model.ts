// The on-device speech model (desktop only): its install status and download,
// shared by the Settings panel and the first-run setup.
//
// Download progress ticks many times a second, so it lives in a small external
// store: only the progress bar (useDownloadProgress) re-renders on a tick, and
// the bar keeps its place if the person moves between Setup and Settings.

import { getMessages } from '@evidra/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { notifyMessages } from '../messages/notify';
import type { SpeechModel, SpeechModelFailureReason } from '../platform';
import { useServices } from '../services';
import { notifyIfAway } from '../shell/notify';

export type DownloadProgress = { received: number; total: number };

/** A model download that ended in failure: `reason` picks the wording, `detail` is the technical trail. */
export class SpeechModelError extends Error {
  constructor(
    readonly reason: SpeechModelFailureReason,
    readonly detail: string,
  ) {
    super(detail);
    this.name = 'SpeechModelError';
  }
}

/** Install state of the model (shared by Settings, Setup, Home's reminder and the router). */
export const speechModelQuery = (model: SpeechModel) => ({
  queryKey: ['speech-model', model.name] as const,
  queryFn: () => model.status(),
});

export const formatMegabytes = (bytes: number) => `${Math.round(bytes / 1_048_576)} MB`;

const progressByModel = new Map<string, DownloadProgress | null>();
const listeners = new Set<() => void>();

const setProgress = (name: string, next: DownloadProgress | null) => {
  progressByModel.set(name, next);
  listeners.forEach((l) => l());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The running download's progress, or null when none is running. */
export const useDownloadProgress = (model: SpeechModel) =>
  useSyncExternalStore(
    subscribe,
    () => progressByModel.get(model.name) ?? null,
    () => null,
  );

/** Whether a download is running; a boolean, so a tick of progress does not re-render. */
export const useIsDownloading = (model: SpeechModel) =>
  useSyncExternalStore(
    subscribe,
    () => (progressByModel.get(model.name) ?? null) !== null,
    () => false,
  );

export function useSpeechModel(model: SpeechModel) {
  const client = useQueryClient();
  const notifier = useServices().platform.notifier;
  const key = speechModelQuery(model).queryKey;
  const { data: status } = useQuery(speechModelQuery(model));
  const download = useMutation({
    mutationFn: async () => {
      const result = await model.download((received, total) =>
        setProgress(model.name, { received, total }),
      );
      if (result.state === 'failed') throw new SpeechModelError(result.reason, result.detail);
      return result;
    },
    onSuccess: (next) => {
      client.setQueryData(key, next);
      // a big download: the person may have gone elsewhere while it ran
      const t = getMessages(notifyMessages).model;
      notifyIfAway(notifier, 'model', { title: t.readyTitle, body: t.readyBody, tag: 'model' });
    },
    // a failed download leaves a partial file: re-read it so "Resume" is accurate
    onError: () => {
      const t = getMessages(notifyMessages).model;
      notifyIfAway(notifier, 'model', { title: t.failedTitle, body: t.failedBody, tag: 'model' });
      return client.invalidateQueries({ queryKey: key });
    },
    onSettled: () => setProgress(model.name, null),
  });
  return { status, download };
}
