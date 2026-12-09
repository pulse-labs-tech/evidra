// The microphone's level as a small moving wave in the recording pill: the
// last seven readings, newest on the right, so the person sees the app is
// hearing them. Read about eleven times a second in animation frames and
// written straight to the bars' style: nothing re-renders. Still and flat
// while paused, since nothing is being recorded then.

import { useMessages } from '@evidra/i18n';
import { useEffect, useRef } from 'react';
import { captureMessages } from '../messages/capture';
import type { CaptureRecorder } from './capture-machine';

const BARS = 7;
const EVERY_MS = 90;
/** a bar never vanishes: silence is a row of dots */
const FLOOR = 0.15;

export function LevelWave({ recorder, paused }: { recorder: CaptureRecorder; paused: boolean }) {
  const t = useMessages(captureMessages).live;
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const bars = [...(box.current?.children ?? [])] as HTMLElement[];
    const draw = (levels: readonly number[]) =>
      bars.forEach((bar, i) => {
        bar.style.transform = `scaleY(${FLOOR + (1 - FLOOR) * (levels[i] ?? 0)})`;
      });
    const levels: number[] = Array.from({ length: BARS }, () => 0);
    draw(levels);
    if (paused) return;
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last >= EVERY_MS) {
        last = now;
        // speech RMS sits around 0.02–0.2: a square root spreads it across the bar
        levels.shift();
        levels.push(Math.min(1, Math.sqrt(recorder.level?.() ?? 0) * 1.8));
        draw(levels);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [recorder, paused]);
  return (
    <>
      <span className="sr-only">{t.inputLevel}</span>
      <span ref={box} aria-hidden="true" className="flex h-6 items-center gap-0.5">
        {Array.from({ length: BARS }, (_, i) => (
          <span
            key={i}
            className="h-6 w-0.5 origin-center scale-y-[0.15] rounded-full bg-current transition-transform duration-100 ease-out motion-reduce:transition-none"
          />
        ))}
      </span>
    </>
  );
}
