import { cn } from '../lib/cn';
// Switch — thumb glides on ease-out-expo and widens while pressed.
export function Switch({
  checked,
  onChange,
  className = '',
  ...props
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      {...props}
      onClick={() => onChange(!checked)}
      className={cn(
        `group inline-flex min-h-11 shrink-0 cursor-pointer items-center focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50`,
        className,
      )}
    >
      <span
        className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-focus group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-surface ${checked ? 'bg-action' : 'bg-line-strong'}`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow-sm shadow-slate-950/25 transition-[translate,width] duration-300 ease-out-expo group-active:w-6 motion-reduce:transition-none ${checked ? 'translate-x-5 group-active:translate-x-4' : 'translate-x-0'}`}
        />
      </span>
    </button>
  );
}
