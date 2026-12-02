// Text input plus `field`, the shared class string for form controls
// (textarea, Select): resting border, darker on hover, action border with a
// soft 3px halo while focused. :focus-visible always matches text fields, so
// typing gets the halo, while a mouse-clicked Select trigger does not keep it.

import { type InputHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export const field =
  'min-h-11 rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-secondary hover:border-line-strong focus-visible:border-action focus-visible:ring-3 focus-visible:ring-action/15 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(field, 'min-w-0', props.className)} />;
}
