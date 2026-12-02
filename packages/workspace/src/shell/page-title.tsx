import { Heading } from '@evidra/ui';

export function PageTitle({ text, description }: { text: string; description: string }) {
  return (
    <div className="mb-7">
      <Heading level={1}>{text}</Heading>
      <p className="mt-2 text-sm leading-6 text-secondary">{description}</p>
    </div>
  );
}
