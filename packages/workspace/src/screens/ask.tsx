import { createRoute, useNavigate } from '@tanstack/react-router';
import { AskPanel } from '../components/ask-panel';
import { rootRoute } from '../routes/root';
import { PageTitle } from '../shell/page-title';

export const askRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ask',
  component: AskScreen,
});

function AskScreen() {
  const navigate = useNavigate();
  return (
    <>
      <PageTitle
        text="Search your meetings"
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
