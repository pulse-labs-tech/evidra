// Small status label; tones map to the semantic color tokens.

import { type ReactNode } from 'react';
import { type Glyph, Icon } from './icon';

export function Badge({
  children,
  tone = 'neutral',
  icon,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'ai' | 'success' | 'warning';
  icon?: Glyph;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${tone === 'ai' ? 'bg-ai-subtle text-ai' : tone === 'success' ? 'bg-success-subtle text-success' : tone === 'warning' ? 'bg-warning-subtle text-warning' : 'bg-subtle text-secondary'}`}
    >
      {icon && <Icon name={icon} className="h-3.5 w-3.5" />}
      {children}
    </span>
  );
}
