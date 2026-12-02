// Initials avatar; alternates action/AI tints by index.

export function Avatar({ name, index = 0 }: { name: string; index?: number }) {
  return (
    <span
      title={name}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-surface text-xs font-semibold ${index % 2 ? 'bg-ai-subtle text-ai' : 'bg-action-subtle text-action'}`}
    >
      {name
        .split(' ')
        .map((n) => n[0])
        .join('')}
    </span>
  );
}
