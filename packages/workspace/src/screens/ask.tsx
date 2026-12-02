import { useSuspenseQuery } from '@tanstack/react-query';
import { createRoute, useNavigate } from '@tanstack/react-router';
import { AskPanel } from '../components/ask-panel';
import { queries } from '../data/queries';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';

// Workspace-wide answers cite the meeting that holds the evidence.
const SOURCE_MEETING = 'product';

export const askRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ask',
  loader: ({ context: { queryClient, services } }) =>
    queryClient.ensureQueryData(queries.segments(services, SOURCE_MEETING)),
  component: AskScreen,
});

function AskScreen() {
  const services = useServices();
  const navigate = useNavigate();
  const { data: segments } = useSuspenseQuery(queries.segments(services, SOURCE_MEETING));
  return (
    <>
      <PageTitle
        text="Ask your workspace"
        description="Every answer should lead back to evidence."
      />
      <AskPanel
        segments={segments}
        onCite={(t) =>
          navigate({
            to: '/meetings/$meetingId',
            params: { meetingId: SOURCE_MEETING },
            search: { tab: 'transcript', t },
          })
        }
      />
    </>
  );
}
