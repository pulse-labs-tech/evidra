// Small status label. Neutral by default; `accent` marks the AI-made, the one
// accent hue; success and warning are state only.

import { type ReactNode } from 'react';
import { type Glyph, Icon } from './icon';

const TONES = {
  neutral: 'bg-subtle text-secondary',
  accent: 'bg-accent-subtle text-accent',
  success: 'bg-success-subtle text-success',
  warning: 'bg-warning-subtle text-warning',
} as const;

export function Badge({
  children,
  tone = 'neutral',
  icon,
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
  icon?: Glyph;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}
    >
      {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}
