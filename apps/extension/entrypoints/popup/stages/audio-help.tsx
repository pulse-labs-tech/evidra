import { Badge, Button, Heading, Input, Panel } from '@evidra/ui';

export function AudioHelpStage({ onBot, onBack }: { onBot: () => void; onBack: () => void }) {
  return (
    <>
      <Badge tone="warning" icon="warning">
        No audio source
      </Badge>
      <Heading className="mt-4">Let’s find another way.</Heading>
      <p className="mt-3 text-sm leading-7 text-secondary">
        Turn on the microphone or tab audio in capture settings. If the browser blocks capture,
        check this site’s microphone permission.
      </p>
      <Panel className="my-4 p-4">
        <Heading level={3}>Use a meeting bot instead</Heading>
        <p className="mt-2 text-sm leading-6 text-secondary">
          A bot can join when browser audio capture isn’t available. Review participant consent
          first.
        </p>
        <Button variant="secondary" className="mt-3 w-full" icon="link" onClick={onBot}>
          Invite a meeting bot
        </Button>
      </Panel>
      <Button className="w-full" onClick={onBack}>
        Back
      </Button>
    </>
  );
}

export function BotStage({
  meetingUrl,
  onSubmit,
  onBack,
}: {
  meetingUrl: string | undefined;
  onSubmit: () => void;
  onBack: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <Badge icon="link">Meeting bot</Badge>
      <Heading className="mt-4">Invite a meeting bot</Heading>
      <label className="mt-4 block text-sm">
        Meeting URL
        <Input required type="url" defaultValue={meetingUrl} className="mt-2 w-full" />
      </label>
      <label className="my-4 flex items-start gap-2 text-sm leading-6">
        <input required type="checkbox" className="mt-1.5" />
        Participants have consented to a recording bot joining.
      </label>
      <Button type="submit" variant="primary" className="w-full">
        Send bot invitation
      </Button>
      <Button className="mt-2 w-full" type="button" onClick={onBack}>
        Back to audio options
      </Button>
    </form>
  );
}
