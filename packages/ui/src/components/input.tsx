// Text input plus `field`, the shared class string for form controls.

import { type InputHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        `min-h-11 min-w-0 rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none placeholder:text-secondary focus:border-action focus:ring-2 focus:ring-focus/25`,
        props.className,
      )}
    />
  );
}

export const field =
  'min-h-11 rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:ring-2 focus:ring-focus';
