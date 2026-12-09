// Whether this computer has a microphone, for the checks before a meeting. The
// list of devices says so without asking for permission (the names stay hidden,
// the kinds do not), and it is read again when a device is plugged in or out.
// Whether the microphone may be used is only known when recording starts: a
// blocked one is reported then, by the recorder.

import { useEffect, useState } from 'react';

export type MicrophoneState = 'checking' | 'found' | 'missing' | 'unknown';

const devices = () =>
  typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.enumerateDevices === 'function'
    ? navigator.mediaDevices
    : null;

export function useMicrophone(): MicrophoneState {
  const [state, setState] = useState<MicrophoneState>(() => (devices() ? 'checking' : 'unknown'));
  useEffect(() => {
    const media = devices();
    if (!media) return;
    let live = true;
    const check = () =>
      media.enumerateDevices().then(
        (list) => {
          if (live) setState(list.some((d) => d.kind === 'audioinput') ? 'found' : 'missing');
        },
        () => {
          if (live) setState('unknown');
        },
      );
    void check();
    media.addEventListener('devicechange', check);
    return () => {
      live = false;
      media.removeEventListener('devicechange', check);
    };
  }, []);
  return state;
}
