// True below Tailwind's `sm` breakpoint (a phone held upright): dialogs rise as
// bottom sheets there instead of growing out of their trigger.

import { useSyncExternalStore } from 'react';

const QUERY = '(max-width: 39.99rem)';

const subscribe = (listener: () => void) => {
  const media = matchMedia(QUERY);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
};

export const useNarrow = () =>
  useSyncExternalStore(
    subscribe,
    () => matchMedia(QUERY).matches,
    () => false,
  );
