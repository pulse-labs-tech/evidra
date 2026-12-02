import { type InputHTMLAttributes, useLayoutEffect, useRef } from 'react';
import { cn } from '../lib/cn';

// Range — token-drawn slider; --fill tracks the value so WebKit can paint the
// played/filled part of the track (Firefox uses ::-moz-range-progress).
export function Range({
  className = '',
  onInput,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const ref = useRef<HTMLInputElement>(null);
  const sync = () => {
    const el = ref.current;
    if (!el) return;
    const min = Number(el.min || 0),
      max = Number(el.max || 100);
    el.style.setProperty(
      '--fill',
      `${max > min ? ((Number(el.value) - min) / (max - min)) * 100 : 0}%`,
    );
  };
  useLayoutEffect(sync, [props.value, props.min, props.max]);
  return (
    <input
      ref={ref}
      type="range"
      {...props}
      onInput={(e) => {
        sync();
        onInput?.(e);
      }}
      className={cn(`range`, className)}
    />
  );
}
