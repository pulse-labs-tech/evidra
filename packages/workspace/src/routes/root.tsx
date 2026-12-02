// The root route: router context (query client + services), the data every
// screen's chrome needs, and the shell.

import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext } from '@tanstack/react-router';
import { queries } from '../data/queries';
import type { WorkspaceServices } from '../platform';
import { AppShell } from '../shell/app-shell';
import { NotFound, RouteError } from '../shell/route-fallbacks';

export type RouterContext = { queryClient: QueryClient; services: WorkspaceServices };

export const rootRoute = createRootRouteWithContext<RouterContext>()({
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
