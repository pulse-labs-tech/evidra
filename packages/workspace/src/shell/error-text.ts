import { StorageError } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { SpeechModelError } from '../data/speech-model';
import { shellMessages } from '../messages/shell';

/**
 * What to show for a failed change, in the language in use: the errors the app knows how to
 * say (storage full or unavailable, a model download that failed) are written for the reader,
 * any other keeps the message it came with.
 */
export function useErrorText(): (error: Error) => string {
  const { storage, download } = useMessages(shellMessages).error;
  return (error) => {
    if (error instanceof StorageError) return storage;
    // the reason first, then the technical trail so a bug report says what actually failed
    if (error instanceof SpeechModelError) {
      return `${download[error.reason]} ${download.detail(error.detail)}`;
    }
    return error.message;
  };
}
