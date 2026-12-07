import { useMessages } from '@evidra/i18n';
import { createRoute, useNavigate } from '@tanstack/react-router';
import { AskPanel } from '../components/ask-panel';
import { askMessages } from '../messages/ask';
import { rootRoute } from '../routes/root';
import { PageTitle } from '../shell/page-title';

export const askRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/ask',
  component: AskScreen,
});

function AskScreen() {
  const t = useMessages(askMessages);
  const navigate = useNavigate();
  return (
    <>
      <PageTitle text={t.pageTitle} description={t.pageDescription} />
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
