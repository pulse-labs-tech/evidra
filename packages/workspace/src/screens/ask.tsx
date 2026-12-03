import { createRoute, useNavigate } from '@tanstack/react-router';
import { AskPanel } from '../components/ask-panel';
import { rootRoute } from '../routes/root';
import { useServices } from '../services';
import { PageTitle } from '../shell/page-title';

export const askRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ask',
  component: AskScreen,
});

function AskScreen() {
  const navigate = useNavigate();
  const search = useServices().ask.mode === 'search';
  return (
    <>
      <PageTitle
        text={search ? 'Search your meetings' : 'Ask your workspace'}
        description="Every answer should lead back to evidence."
      />
      {/* each claim names the meeting that holds its evidence */}
      <AskPanel
        onCite={(claim) =>
          navigate({
            to: '/meetings/$meetingId',
            params: { meetingId: claim.meetingId },
            search: { tab: 'transcript', t: claim.sourceSeconds },
          })
        }
      />
    </>
  );
}
