// The workspace frame: sidebar (collapsible to a rail), header with search,
// theme, notifications and "New meeting", status banners, the routed page,
// the mobile tab bar, the toast and the dialog host.

import { modKey } from '@evidra/core';
import {
  Avatar,
  Button,
  buttonClass,
  cn,
  type Glyph,
  Icon,
  NotificationBell,
  ThemeSwitch,
  Toast,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useLayoutEffect, useState } from 'react';
import { CaptureClock } from '../capture/capture-clock';
import { useCaptureStatus } from '../capture/capture-context';
import { queries } from '../data/queries';
import { useNotifications } from '../dialogs/notifications';
import { useServices } from '../services';
import { DialogHost } from './dialog-host';
import { useTheme } from './theme';
import { useToastMessage, useUiActions } from './ui-state';
import { useOnline } from './use-online';
import { useGlobalShortcuts } from './use-shortcuts';

type NavItem = {
  to: '/' | '/meetings' | '/ask' | '/automations' | '/integrations' | '/settings';
  label: string;
  icon: Glyph;
};

const NAV: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home' },
  { to: '/meetings', label: 'Meetings', icon: 'meeting' },
  { to: '/ask', label: 'Ask', icon: 'spark' },
  { to: '/automations', label: 'Automations', icon: 'workflow' },
  { to: '/integrations', label: 'Integrations', icon: 'integrations' },
];
// TanStack Link marks the current route with data-status="active"; styling that
// attribute (rather than activeProps, which concatenates classes without
// tailwind-merge) makes the active colours win over the base hover reliably.
const NAV_ACTIVE =
  'data-[status=active]:bg-action-subtle data-[status=active]:text-action data-[status=active]:hover:bg-action-subtle data-[status=active]:hover:text-action';

/** Pages that only simulate (nothing is connected behind them): demo only. */
const SIMULATED: ReadonlySet<NavItem['to']> = new Set(['/automations', '/integrations']);

const MOBILE_NAV: NavItem[] = [
  ...NAV.slice(0, 3),
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export function AppShell() {
  const services = useServices();
  const { data: profile } = useSuspenseQuery(queries.profile(services));
  const notifications = useNotifications();
  // with real data, automations and integrations are not connected yet: not in the nav
  const nav = services.platform.demo ? NAV : NAV.filter((n) => !SIMULATED.has(n.to));
  const { dark, setTheme } = useTheme();
  const { openDialog } = useUiActions();
  const capture = useCaptureStatus();
  const online = useOnline();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [rail, setRail] = useState(false);
  // the notices already seen; a new one (a transcript just made) lights the bell again
  const [seen, setSeen] = useState<readonly string[]>([]);
  useGlobalShortcuts();

  // the scheme class sits on <html> so portals (dialogs, listboxes) inherit it
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('scheme-dark', dark);
    document.documentElement.classList.toggle('scheme-light', !dark);
  }, [dark]);

  const unread = notifications.filter((n) => !seen.includes(n.text)).length;
  const isDetail = pathname.startsWith('/meetings/');

  // first-run setup stands on its own: no sidebar, search or tab bar
  if (pathname === '/setup')
    return (
      <div className="min-h-dvh overflow-x-clip bg-canvas font-sans text-ink">
        <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 sm:px-8">
          <span className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-action text-on-action">
              <Icon name="file" />
            </span>
            <span className="text-xl font-bold tracking-tight">
              evidra<span className="text-action">.</span>
            </span>
          </span>
          <ThemeSwitch dark={dark} onDarkChange={(next) => setTheme(next ? 'dark' : 'light')} />
        </header>
        <main id="main-content" tabIndex={-1} className="outline-none">
          <Outlet />
        </main>
        <ToastHost />
        <DialogHost />
      </div>
    );

  return (
    <div className="min-h-dvh overflow-x-clip bg-canvas font-sans text-ink">
      <a
        href="#main-content"
        className="fixed -top-20 left-4 z-[80] rounded-lg bg-action px-4 py-3 text-on-action focus:top-4"
      >
        Skip to content
      </a>
      <aside
        id="app-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden whitespace-nowrap border-r border-line bg-surface md:flex',
          'transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
          rail ? 'w-16' : 'w-60',
        )}
      >
        <div className={cn('flex h-16 items-center gap-2.5', rail ? 'justify-center' : 'px-5')}>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-action text-on-action">
            <Icon name="file" />
          </span>
          {!rail && (
            <span className="text-xl font-bold tracking-tight">
              evidra<span className="text-action">.</span>
            </span>
          )}
        </div>
        {!rail && (
          <div className="px-3 pb-6 pt-3">
            <Link
              to="/settings"
              className={cn(
                buttonClass('secondary'),
                'group w-full justify-start px-2 active:scale-100',
              )}
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-subtle text-xs font-semibold">
                {profile.workspace.slice(0, 1).toUpperCase()}
              </span>
              <span className="flex-1 truncate text-left">{profile.workspace}</span>
              <Icon
                name="chevron"
                className="h-4 w-4 text-secondary transition-[translate,color] duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
              />
            </Link>
            <p className="ml-3 mt-5 text-xs font-medium tracking-widest text-secondary">
              WORKSPACE
            </p>
          </div>
        )}
        <nav aria-label="Main navigation" className="flex flex-col gap-1 px-2">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              aria-label={rail ? n.label : undefined}
              title={rail ? n.label : undefined}
              activeOptions={{ exact: n.to === '/' }}
              className={cn(
                buttonClass(),
                'w-full active:scale-100',
                rail ? 'px-0' : 'justify-start px-3',
                NAV_ACTIVE,
              )}
            >
              {/* the current page's icon turns duotone, alongside its tint */}
              {({ isActive }) => (
                <>
                  <Icon name={n.icon} weight={isActive ? 'duotone' : 'regular'} />
                  {!rail && n.label}
                </>
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto p-2">
          {!rail && (
            <div className="mx-2 mb-5 whitespace-normal rounded-lg border border-line bg-canvas p-3">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Icon name="shield" className="h-4 w-4 text-secondary" />
                Private workspace
              </div>
              <p className="mt-2 text-xs leading-5 text-secondary">
                Your evidence stays in your control.
              </p>
            </div>
          )}
          <Link
            to="/settings"
            aria-label={rail ? 'Settings' : undefined}
            className={cn(
              buttonClass(),
              'w-full active:scale-100',
              rail ? 'px-0' : 'justify-start px-3',
              NAV_ACTIVE,
            )}
          >
            {({ isActive }) => (
              <>
                <Icon name="settings" weight={isActive ? 'duotone' : 'regular'} />
                {!rail && 'Settings'}
              </>
            )}
          </Link>
          <div className="mt-3 flex items-center gap-2 border-t border-line px-1 pt-4">
            <Avatar name={profile.name} />
            {!rail && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{profile.name}</p>
                <p className="text-xs text-secondary">Personal account</p>
              </div>
            )}
          </div>
        </div>
      </aside>
      {/* collapse handle: sits on the sidebar's edge, outside both the sidebar
          and the header, and rides the edge as the width eases (300ms
          ease-out-expo); the chevron turns to point the way it will move */}
      <Button
        variant="secondary"
        icon="chevron"
        aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!rail}
        aria-controls="app-sidebar"
        onClick={() => setRail(!rail)}
        className={cn(
          // 24px visible, 44px hit area through the ::before
          'fixed top-5 z-40 hidden h-6 min-h-6 w-6 rounded-full text-secondary shadow-sm shadow-slate-950/5 before:absolute before:-inset-2.5 hover:text-ink md:inline-flex',
          'transition-[left,color,background-color,border-color,box-shadow,scale] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
          '[&>svg]:h-3 [&>svg]:w-3[&>svg]:transition-transform [&>svg]:duration-300 [&>svg]:ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:[&>svg]:transition-none',
          rail ? 'left-[52px]' : 'left-[228px] [&>svg]:rotate-180',
        )}
      />

      <div
        className={cn(
          'transition-[margin-left] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
          rail ? 'md:ml-16' : 'md:ml-60',
        )}
      >
        <header className="flex h-14 items-center gap-4 border-b border-line bg-surface px-4 md:pl-8 lg:px-8">
          {/* brand mark while the sidebar (and its logo) is hidden */}
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-action text-on-action md:hidden"
          >
            <Icon name="file" className="h-4 w-4" />
          </span>
          <Button
            icon="search"
            aria-label="Search meetings, people, or evidence"
            onClick={() => openDialog({ id: 'search' })}
            className="-ml-2 min-w-0 flex-1 justify-start px-2 active:scale-100 sm:max-w-md"
          >
            <span className="hidden truncate sm:inline">Search meetings, people, or evidence</span>
            <kbd className="ml-auto hidden rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-secondary lg:inline">
              {modKey()} K
            </kbd>
          </Button>
          {/* one action cluster: the two quiet controls sit 4px apart (their
              44px hit boxes already carry the breathing room) and the primary
              action steps 8px further out, so the glyph-to-glyph rhythm is even */}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <ThemeSwitch dark={dark} onDarkChange={(next) => setTheme(next ? 'dark' : 'light')} />
            <NotificationBell
              count={unread}
              onClick={() => {
                setSeen(notifications.map((n) => n.text));
                openDialog({ id: 'notifications' });
              }}
              className="hidden sm:inline-flex"
            />
            <Button
              variant="primary"
              aria-label="New meeting"
              aria-keyshortcuts={modKey() === '⌘' ? 'Meta+N' : 'Control+N'}
              onClick={() => openDialog({ id: 'new-meeting' })}
              className="group/cta ml-2 max-sm:w-11 max-sm:px-0"
            >
              {/* the plus turns a quarter on hover: 300ms ease-out-expo */}
              <Icon
                name="plus"
                className="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/cta:rotate-90 motion-reduce:transition-none"
              />
              <span className="hidden sm:inline">New meeting</span>
              <kbd className="hidden rounded border border-on-action/25 px-1.5 py-0.5 font-mono text-[11px] text-on-action/80 xl:inline">
                {modKey()} N
              </kbd>
            </Button>
          </div>
        </header>

        {!online && (
          <div
            role="status"
            className="flex items-center gap-2 border-b border-line bg-warning-subtle px-6 py-3 text-sm text-warning"
          >
            <Icon name="cloud" />
            {capture.recording
              ? 'Recording locally · Will sync when online'
              : 'Offline · Local notes and actions remain available. External services are unavailable.'}
          </div>
        )}
        {capture.recording && pathname !== '/capture/live' && (
          <div className="flex items-center justify-between gap-3 border-b border-line bg-danger-subtle px-6 py-2">
            <span className="flex items-center gap-2 text-sm">
              <span className="h-2 w-2 rounded-full bg-danger" />
              {capture.paused ? 'Paused' : 'Recording'} · <CaptureClock className="tabular-nums" />
            </span>
            <Link to="/capture/live" className={cn(buttonClass(), 'text-ink hover:bg-surface/60')}>
              Return to recording <Icon name="arrow" />
            </Link>
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'mx-auto px-4 pb-28 pt-8 outline-none sm:px-6 lg:px-8',
            isDetail ? 'max-w-screen-2xl' : 'max-w-7xl',
          )}
        >
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-surface px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
      >
        {MOBILE_NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            activeOptions={{ exact: n.to === '/' }}
            className={cn(
              buttonClass(),
              'flex-col gap-1 py-2 text-xs hover:bg-transparent data-[status=active]:text-action data-[status=active]:hover:text-action',
            )}
          >
            {({ isActive }) => (
              <>
                <Icon name={n.icon} weight={isActive ? 'duotone' : 'regular'} />
                {n.label}
              </>
            )}
          </Link>
        ))}
      </nav>

      <ToastHost />
      <DialogHost />
    </div>
  );
}

// Reads the toast itself, so showing one never re-renders the shell.
function ToastHost() {
  const toast = useToastMessage();
  const { dismissToast } = useUiActions();
  // the last message stays mounted while the toast plays its exit; adjusted
  // during render so a new toast shows on its first paint
  const [last, setLast] = useState(toast);
  if (toast && toast !== last) setLast(toast);
  const shown = toast || last;
  if (!shown) return null;
  return (
    <Toast
      key={shown}
      open={toast !== ''}
      message={shown}
      onDismiss={dismissToast}
      className="fixed bottom-24 left-1/2 z-[70] w-11/12 max-w-lg -translate-x-1/2 md:bottom-8"
    />
  );
}
