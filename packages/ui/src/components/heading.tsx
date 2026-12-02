// Page and section headings (h1–h3) on the type scale.

import { type ReactNode } from 'react';
import { cn } from '../lib/cn';

export function Heading({
  children,
  level = 2,
  className = '',
}: {
  children: ReactNode;
  level?: 1 | 2 | 3;
  className?: string;
}) {
  const Tag = `h${level}` as 'h1' | 'h2' | 'h3';
  return (
    <Tag
      className={cn(
        `${level === 1 ? 'text-2xl font-bold tracking-tight' : level === 2 ? 'text-lg font-semibold' : 'text-base font-semibold'}`,
        className,
      )}
    >
      {children}
    </Tag>
  );
}
