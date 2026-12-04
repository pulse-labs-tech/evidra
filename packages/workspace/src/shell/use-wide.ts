// True from Tailwind's `xl` breakpoint up: a meeting shows its transcript and
// its other tabs side by side there, and as one tab strip below.

import { useSyncExternalStore } from 'react';

const QUERY = '(min-width: 80rem)';

const subscribe = (listener: () => void) => {
  const media = matchMedia(QUERY);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
};

export const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => matchMedia(QUERY).matches,
    () => false,
  );
