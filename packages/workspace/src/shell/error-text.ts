import { StorageError } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { shellMessages } from '../messages/shell';

/**
 * What to show for a failed change, in the language in use: the one error the app
 * knows how to say (storage full or unavailable) is written for the reader, any
 * other keeps the message it came with.
 */
export function useErrorText(): (error: Error) => string {
  const { storage } = useMessages(shellMessages).error;
  return (error) => (error instanceof StorageError ? storage : error.message);
}
