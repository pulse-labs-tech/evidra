import { type ReactNode } from 'react';
import { cn } from '../lib/cn';

export type Glyph =
  | 'phone'
  | 'home'
  | 'meeting'
  | 'search'
  | 'spark'
  | 'workflow'
  | 'integrations'
  | 'settings'
  | 'bell'
  | 'plus'
  | 'arrow'
  | 'chevron'
  | 'clock'
  | 'users'
  | 'check'
  | 'close'
  | 'mic'
  | 'upload'
  | 'link'
  | 'shield'
  | 'file'
  | 'sun'
  | 'moon'
  | 'panel'
  | 'play'
  | 'pause'
  | 'warning'
  | 'cloud'
  | 'bookmark';

export function Icon({ name, className = '' }: { name: Glyph; className?: string }) {
  const paths: Record<Glyph, ReactNode> = {
    phone: (
      <>
        <rect x="6.5" y="2" width="11" height="20" rx="2.5" />
        <path d="M11 18h2" />
      </>
    ),
    home: (
      <>
        <path d="m3 10 9-7 9 7v10H3Z" />
        <path d="M9 20v-7h6v7" />
      </>
    ),
    meeting: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2" />
      </>
    ),
    search: (
      <>
        <circle cx="10" cy="10" r="6" />
        <path d="m15 15 5 5" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z" />
        <path d="M20 2v4m-2-2h4" />
      </>
    ),
    workflow: (
      <>
        <rect x="3" y="3" width="6" height="6" rx="1" />
        <rect x="15" y="15" width="6" height="6" rx="1" />
        <rect x="3" y="15" width="6" height="6" rx="1" />
        <path d="M6 9v6m3-9h9v9" />
      </>
    ),
    integrations: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    settings: (
      <>
        <path d="m9 3-1 3-3 1v4l-2 2 2 3 3 1 1 4h5l1-4 3-1 3-3-2-2V7l-4-1-1-3Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    bell: (
      <>
        <path d="M5 16h14l-2-3V8a5 5 0 0 0-10 0v5Zm5 4h4" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    chevron: <path d="m9 5 7 7-7 7" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    users: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 21v-3a6 6 0 0 1 12 0v3m2-16a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    close: <path d="m6 6 12 12M6 18 18 6" />,
    mic: (
      <>
        <rect x="9" y="2" width="6" height="13" rx="3" />
        <path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6" />
      </>
    ),
    link: <path d="m10 7 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3m1 6 8-8" />,
    shield: (
      <>
        <path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),
    file: (
      <>
        <path d="M14 3H5v18h14V8Zm0 0v5h5M8 12h8m-8 4h6" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
      </>
    ),
    moon: <path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z" />,
    panel: (
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M9 4v16m7-12-3 4 3 4" />
      </>
    ),
    play: <path d="m8 4 12 8-12 8Z" />,
    pause: <path d="M8 5v14m8-14v14" />,
    warning: (
      <>
        <path d="m12 3 10 18H2Z" />
        <path d="M12 9v5m0 3v1" />
      </>
    ),
    cloud: <path d="M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5.5 5.5 0 0 1 0 11Zm3-6 3 3 5-5" />,
    bookmark: <path d="M6 3h12v18l-6-4-6 4Z" />,
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(`h-5 w-5 shrink-0`, className)}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
