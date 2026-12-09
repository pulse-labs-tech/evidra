// The workspace frame: sidebar (collapsible to a rail), header with search,
// theme, notifications and "New meeting", status banners, the routed page,
// the mobile tab bar, the toast and the dialog host.

import { modKey } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import {
  Avatar,
  Button,
  buttonClass,
  cn,
  type Glyph,
  Icon,
  Logo,
  LogoMark,
  NotificationBell,
  ThemeSwitch,
  tooltipProps,
  Toast,
} from '@evidra/ui';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { useLayoutEffect, useState } from 'react';
import { CaptureClock, CaptureProgressValue } from '../capture/capture-clock';
import { useCaptureStatus } from '../capture/capture-context';
import { queries } from '../data/queries';
import { shellMessages } from '../messages/shell';
import { useNotifications } from '../dialogs/notifications';
import { useServices } from '../services';
import { DialogHost } from './dialog-host';
import { useTheme } from './theme';
import { useToastMessage, useUiActions } from './ui-state';
import { useOnline } from './use-online';
import { useGlobalShortcuts } from './use-shortcuts';

type NavItem = {
  to: '/' | '/meetings' | '/ask' | '/automations' | '/integrations' | '/settings';
  /** the key of its name in `shellMessages.nav` */
  id: keyof typeof shellMessages.en.nav;
  icon: Glyph;
};

const NAV: NavItem[] = [
  { to: '/', id: 'home', icon: 'home' },
  { to: '/meetings', id: 'meetings', icon: 'meeting' },
  { to: '/ask', id: 'ask', icon: 'ask' },
  { to: '/automations', id: 'automations', icon: 'workflow' },
  { to: '/integrations', id: 'integrations', icon: 'integrations' },
];
// TanStack Link marks the current route with data-status="active"; styling that
// attribute (rather than activeProps, which concatenates classes without
// tailwind-merge) makes the active colours win over the base hover reliably.
const NAV_ACTIVE =
  'data-[status=active]:bg-accent-subtle data-[status=active]:text-accent data-[status=active]:hover:bg-accent-subtle data-[status=active]:hover:text-accent';

// five fit a phone: Integrations is reached from Automations
const MOBILE_NAV: NavItem[] = [
  ...NAV.slice(0, 4),
  { to: '/settings', id: 'settings', icon: 'settings' },
];

export function AppShell() {
  const m = useMessages(shellMessages);
  const services = useServices();
  const { data: profile } = useSuspenseQuery(queries.profile(services));
  const notifications = useNotifications();
  const { dark, setTheme } = useTheme();
  const { openDialog } = useUiActions();
  const capture = useCaptureStatus();
  const transcribing = capture.processing && !capture.ready && !capture.failed;
  const navigate = useNavigate();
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

  const unread = notifications.filter((n) => !seen.includes(n.id)).length;
  const isDetail = pathname.startsWith('/meetings/');

  // first-run setup stands on its own: no sidebar, search or tab bar
  if (pathname === '/setup')
    return (
      <div className="min-h-dvh overflow-x-clip bg-canvas font-sans text-ink">
        <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 sm:px-8">
          <Logo />
          <ThemeSwitch
            dark={dark}
            onDarkChange={(next) => setTheme(next ? 'dark' : 'light')}
            labels={m.theme}
          />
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
        className="fixed -top-20 left-4 z-[80] rounded-md bg-action px-4 py-3 text-on-action focus:top-4"
      >
        {m.skipToContent}
      </a>
      <aside
        id="app-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden flex-col overflow-hidden whitespace-nowrap border-r border-line bg-surface md:flex',
          'transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
          rail ? 'w-16' : 'w-60',
        )}
      >
        <div className={cn('flex h-16 items-center', rail ? 'justify-center' : 'px-5')}>
          <Logo wordmark={!rail} />
        </div>
        {!rail && (
          // the workspace's name heads the nav; it is changed in Settings (the
          // one way there, at the foot of the sidebar)
          <p className="truncate px-5 pb-3 pt-4 text-xs font-medium text-secondary">
            {profile.workspace}
          </p>
        )}
        <nav aria-label={m.mainNavigation} className="flex flex-col gap-1 px-2">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              aria-label={rail ? m.nav[n.id] : undefined}
              // the collapsed rail has no words: its tooltip opens to the right of the icon
              {...tooltipProps(rail ? m.nav[n.id] : undefined, undefined, 'right')}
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
                  {!rail && m.nav[n.id]}
                </>
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto p-2">
          {!rail && (
            <div className="mx-3 mb-4 whitespace-normal text-xs leading-5 text-secondary">
              <p className="flex items-center gap-2 font-medium text-ink">
                <Icon name="shield" className="h-4 w-4 text-secondary" />
                {m.privateWorkspace}
              </p>
              <p className="mt-1 pl-6">{m.evidenceStays}</p>
            </div>
          )}
          <Link
            to="/settings"
            aria-label={rail ? m.nav.settings : undefined}
            {...tooltipProps(rail ? m.nav.settings : undefined, undefined, 'right')}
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
                {!rail && m.nav.settings}
              </>
            )}
          </Link>
          <div className="mt-3 flex items-center gap-2 border-t border-line px-1 pt-4">
            <Avatar name={profile.name} />
            {!rail && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{profile.name}</p>
                <p className="text-xs text-secondary">{m.personalAccount}</p>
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
        aria-label={rail ? m.expandSidebar : m.collapseSidebar}
        aria-expanded={!rail}
        aria-controls="app-sidebar"
        onClick={() => setRail(!rail)}
        className={cn(
          // 24px visible, 44px hit area through the ::before
          'fixed top-5 z-40 hidden h-6 min-h-6 w-6 rounded-full text-secondary before:absolute before:-inset-2.5 hover:text-ink md:inline-flex',
          'transition-[left,color,background-color,border-color,box-shadow,scale] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
          '[&>svg]:h-3 [&>svg]:w-3 [&>svg]:transition-transform [&>svg]:duration-300 [&>svg]:ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:[&>svg]:transition-none',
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
          <LogoMark className="md:hidden" />
          <Button
            icon="search"
            aria-label={m.search}
            onClick={() => openDialog({ id: 'search' })}
            className="-ml-2 min-w-0 flex-1 justify-start px-2 active:scale-100 sm:max-w-md"
          >
            <span className="hidden truncate sm:inline">{m.search}</span>
            <kbd className="ml-auto hidden rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[11px] text-secondary lg:inline">
              {modKey()} K
            </kbd>
          </Button>
          {/* one action cluster: the two quiet controls sit 4px apart (their
              44px hit boxes already carry the breathing room) and the primary
              action steps 8px further out, so the glyph-to-glyph rhythm is even */}
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <ThemeSwitch
              dark={dark}
              onDarkChange={(next) => setTheme(next ? 'dark' : 'light')}
              labels={m.theme}
            />
            <NotificationBell
              label={m.notifications}
              countLabel={m.notificationsUnread(unread)}
              count={unread}
              onClick={() => {
                setSeen(notifications.map((n) => n.id));
                openDialog({ id: 'notifications' });
              }}
              className="hidden sm:inline-flex"
            />
            <Button
              variant="primary"
              aria-label={m.newMeeting}
              aria-keyshortcuts={modKey() === '⌘' ? 'Meta+N' : 'Control+N'}
              onClick={() => void navigate({ to: '/capture/live' })}
              className="group/cta ml-2 max-sm:w-11 max-sm:px-0"
            >
              {/* the plus turns a quarter on hover: 300ms ease-out-expo */}
              <Icon
                name="plus"
                className="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/cta:rotate-90 motion-reduce:transition-none"
              />
              <span className="hidden sm:inline">{m.newMeeting}</span>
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
            {capture.recording ? m.offlineRecording : m.offline}
          </div>
        )}
        {transcribing && pathname !== '/capture/live' && (
          <div className="flex items-center justify-between gap-3 border-b border-line bg-subtle px-6 py-2">
            <span className="flex items-center gap-2 text-sm">
              <Icon name="file" className="h-4 w-4 text-secondary" />
              {m.transcribing} ·{' '}
              <span className="font-mono tabular-nums">
                <CaptureProgressValue />%
              </span>
            </span>
            <Link to="/capture/live" className={cn(buttonClass(), 'text-ink hover:bg-surface/60')}>
              {m.viewProgress} <Icon name="arrow" />
            </Link>
          </div>
        )}
        {capture.recording && pathname !== '/capture/live' && (
          <div className="flex items-center justify-between gap-3 border-b border-line bg-danger-subtle px-6 py-2">
            <span className="flex items-center gap-2 text-sm">
              <span className="h-2 w-2 rounded-full bg-danger" />
              {capture.paused ? m.paused : m.recording} · <CaptureClock className="tabular-nums" />
            </span>
            <Link to="/capture/live" className={cn(buttonClass(), 'text-ink hover:bg-surface/60')}>
              {m.returnToRecording} <Icon name="arrow" />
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
        aria-label={m.mobileNavigation}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
      >
        {MOBILE_NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            activeOptions={{ exact: n.to === '/' }}
            className={cn(
              buttonClass(),
              'flex-col gap-1 py-2 text-xs hover:bg-transparent data-[status=active]:text-accent data-[status=active]:hover:text-accent',
            )}
          >
            {({ isActive }) => (
              <>
                <Icon name={n.icon} weight={isActive ? 'duotone' : 'regular'} />
                {m.nav[n.id]}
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
  const m = useMessages(shellMessages);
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
      dismissLabel={m.dismissToast}
      onDismiss={dismissToast}
      className="fixed bottom-24 left-1/2 z-[70] w-11/12 max-w-lg -translate-x-1/2 md:bottom-8"
    />
  );
}
