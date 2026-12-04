// Initials avatar. One neutral tint: a second hue per person would be colour
// that means nothing; the stack's surface ring separates the overlap.

export function Avatar({ name }: { name: string }) {
  return (
    <span
      title={name}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-surface bg-subtle text-xs font-semibold text-ink ring-1 ring-inset ring-line"
    >
      {name
        .split(' ')
        .map((n) => n[0])
        .join('')}
    </span>
  );
}
