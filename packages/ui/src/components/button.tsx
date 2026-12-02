import { type ButtonHTMLAttributes } from 'react';
import { type Glyph, Icon } from './icon';
import { tooltipProps } from './tooltip';
import { cn } from '../lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/** Button styling for elements that must not be <button>, such as router links. */
export const buttonClass = (variant: ButtonVariant = 'ghost') =>
  `inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-subtle disabled:text-secondary disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100 ${variant === 'primary' ? 'bg-action text-on-action hover:bg-action-hover' : variant === 'danger' ? 'bg-danger text-white hover:bg-danger-hover' : variant === 'secondary' ? 'border border-line bg-surface text-ink hover:bg-subtle' : 'text-secondary hover:bg-subtle'}`;

export function Button({
  variant = 'ghost',
  icon,
  children,
  className = '',
  title,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: Glyph;
}) {
  // icon-only buttons get the shared tooltip (their title, else their aria-label)
  const tip = tooltipProps(
    children
      ? undefined
      : (title ?? (props['aria-label'] ? String(props['aria-label']) : undefined)),
  );
  return (
    <button
      title={children ? title : undefined}
      {...props}
      onPointerEnter={(e) => {
        props.onPointerEnter?.(e);
        tip.onPointerEnter(e);
      }}
      onPointerLeave={(e) => {
        props.onPointerLeave?.(e);
        tip.onPointerLeave(e);
      }}
      onFocus={(e) => {
        props.onFocus?.(e);
        tip.onFocus(e);
      }}
      onBlur={(e) => {
        props.onBlur?.(e);
        tip.onBlur(e);
      }}
      className={cn(buttonClass(variant), className)}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
