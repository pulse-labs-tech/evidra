// The root route: router context (query client + services), the data every
// screen's chrome needs, and the shell.

import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, redirect } from '@tanstack/react-router';
import { queries } from '../data/queries';
import { speechModelQuery } from '../data/speech-model';
import type { WorkspaceServices } from '../platform';
import { AppShell } from '../shell/app-shell';
import { NotFound, RouteError } from '../shell/route-fallbacks';
import { isSetupDone, markSetupDone } from '../shell/setup-state';

export type RouterContext = { queryClient: QueryClient; services: WorkspaceServices };

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  // First launch of the desktop app without its speech model: setup comes
  // first. Anywhere else, or once setup was finished or set aside, this is a
  // single storage read.
  beforeLoad: async ({ context: { queryClient, services }, location }) => {
    const model = services.platform.speechModel;
    if (!model || location.pathname === '/setup' || isSetupDone()) return;
    const status = await queryClient
      .ensureQueryData(speechModelQuery(model))
      // a model that cannot be checked is no reason to block the app
      .catch(() => null);
    if (!status) return;
    if (status.state === 'ready') {
      markSetupDone();
      return;
    }
    throw redirect({ to: '/setup' });
  },
  loader: ({ context: { queryClient, services } }) =>
    Promise.all([
      queryClient.ensureQueryData(queries.profile(services)),
      queryClient.ensureQueryData(queries.actionItems(services)),
      queryClient.ensureQueryData(queries.automation(services)),
    ]),
  component: AppShell,
  notFoundComponent: NotFound,
  errorComponent: RouteError,
});
