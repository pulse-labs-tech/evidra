// The workspace router and the component that mounts it. Both apps call
// createWorkspaceRouter with their own history (browser on the web, hash in
// Electron, where pages load from file://) and their own services.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRouter, type RouterHistory, RouterProvider } from '@tanstack/react-router';
import { CaptureContext } from './capture/capture-context';
import { createCaptureMachine } from './capture/capture-machine';
import { CaptureSync } from './capture/capture-sync';
import { NotifyWhenDone } from './capture/notify-when-done';
import type { WorkspaceServices } from './platform';
import { rootRoute } from './routes/root';
import { askRoute } from './screens/ask';
import { automationsRoute } from './screens/automations';
import { liveRoute } from './screens/capture';
import { homeRoute } from './screens/home';
import { integrationsRoute } from './screens/integrations';
import { meetingRoute } from './screens/meeting-detail';
import { meetingsRoute } from './screens/meetings';
import { settingsRoute } from './screens/settings';
import { setupRoute } from './screens/setup';
import { ServicesContext } from './services';
import { MeetingLinkOpener } from './shell/meeting-link-opener';
import { UiStateProvider } from './shell/ui-state';

const routeTree = rootRoute.addChildren([
  homeRoute,
  meetingsRoute,
  meetingRoute,
  askRoute,
  automationsRoute,
  integrationsRoute,
  settingsRoute,
  liveRoute,
  setupRoute,
]);

export function createWorkspaceRouter({
  services,
  history,
  queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }),
}: {
  services: WorkspaceServices;
  history?: RouterHistory;
  queryClient?: QueryClient;
}) {
  const captureLogic = createCaptureMachine(
    services.platform.processMeeting,
    services.platform.recorder,
  );
  return createRouter({
    routeTree,
    history,
    context: { queryClient, services },
    defaultPreload: 'intent',
    // loaders read through the query cache, which owns freshness
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>
        <ServicesContext value={services}>
          <CaptureContext.Provider logic={captureLogic}>
            <CaptureSync />
            <UiStateProvider>
              <MeetingLinkOpener />
              <NotifyWhenDone />
              {children}
            </UiStateProvider>
          </CaptureContext.Provider>
        </ServicesContext>
      </QueryClientProvider>
    ),
  });
}

export type WorkspaceRouter = ReturnType<typeof createWorkspaceRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: WorkspaceRouter;
  }
}

export function WorkspaceApp({ router }: { router: WorkspaceRouter }) {
  return <RouterProvider router={router} />;
}
