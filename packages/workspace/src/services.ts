// The services (repository, ask, platform) for components. Route loaders get
// the same instances from the router context; WorkspaceApp provides both.

import { createContext, use } from 'react';
import type { WorkspaceServices } from './platform';

export const ServicesContext = createContext<WorkspaceServices | null>(null);

export function useServices(): WorkspaceServices {
  const services = use(ServicesContext);
  if (!services) throw new Error('useServices must be used inside <WorkspaceApp>');
  return services;
}
