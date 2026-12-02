// Bordered surface card — the base container for content blocks.

import { type ReactNode } from 'react';
import { cn } from '../lib/cn';

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={cn(`min-w-0 rounded-xl border border-line bg-surface`, className)}>
      {children}
    </section>
  );
}
