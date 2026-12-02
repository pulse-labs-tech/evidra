// One capture actor for the whole workspace, so the recording banner, the
// live screen and the processing screen all read the same session.

import { createActorContext } from '@xstate/react';
import { createCaptureMachine } from './capture-machine';

export const CaptureContext = createActorContext(createCaptureMachine());

const shallowEqual = <T extends Record<string, unknown>>(a: T, b: T) =>
  Object.keys(a).every((k) => Object.is(a[k], b[k]));

export const useCapture = () => {
  const state = CaptureContext.useSelector(
    (s) => ({
      recording: s.matches('recording'),
      paused: s.matches({ recording: 'paused' }),
      /** processing, or finished and not yet dismissed */
      processing: s.matches('processing') || s.matches('ready'),
      ready: s.matches('ready'),
      ...s.context,
    }),
    shallowEqual,
  );
  const send = CaptureContext.useActorRef().send;
  return { ...state, send };
};
