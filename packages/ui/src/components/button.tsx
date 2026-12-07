// Button and `buttonClass` (the same styling for router links).
// States, shared by every variant:
// - hover: a quiet step (ghost → subtle fill + ink text, secondary → darker
//   border, tonal → a stronger tint); none of it applies while disabled
// - focus-visible: 2px focus ring with a 2px surface offset, so it reads on
//   the primary fill too
// - active: scale 0.97 (pressable feel); large surfaces use `cardLink`/`listRow`
//   from ./panel instead, which never scale
// - disabled: 50% opacity, not-allowed cursor, no hover change
// Icon-only buttons are square (44×44) and get the shared tooltip.

import { type ButtonHTMLAttributes } from 'react';
import { cn } from '../lib/cn';
import { type Glyph, Icon, type IconWeight } from './icon';
import { tooltipProps } from './tooltip';

export type ButtonVariant = 'primary' | 'secondary' | 'tonal' | 'ghost' | 'danger';

const BASE =
  'inline-flex min-h-11 shrink-0 select-none items-center justify-center gap-2 rounded-md px-3 text-sm font-medium outline-none transition-[color,background-color,border-color,box-shadow,scale] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-action text-on-action hover:bg-action-hover disabled:hover:bg-action',
  danger: 'bg-danger-fill text-white hover:bg-danger-fill-hover disabled:hover:bg-danger-fill',
  secondary:
    'border border-line bg-surface text-ink hover:border-line-strong hover:bg-subtle disabled:hover:border-line disabled:hover:bg-surface',
  // the main feature's secondary controls (transport, pause): the accent tint
  // steps up on hover instead of changing hue
  tonal: 'bg-accent-subtle text-accent hover:bg-accent/15 disabled:hover:bg-accent-subtle',
  ghost:
    'text-secondary hover:bg-subtle hover:text-ink disabled:hover:bg-transparent disabled:hover:text-secondary',
};

/** Button styling for elements that must not be <button>, such as router links. */
export const buttonClass = (variant: ButtonVariant = 'ghost') => `${BASE} ${VARIANTS[variant]}`;

export function Button({
  variant = 'ghost',
  icon,
  iconWeight,
  children,
  className = '',
  title,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  icon?: Glyph;
  /** `duotone` marks a toggled-on state, such as a saved bookmark */
  iconWeight?: IconWeight;
}) {
  // icon-only buttons get the shared tooltip (their title, else their aria-label)
  const tip = tooltipProps(
    children
      ? undefined
      : (title ?? (props['aria-label'] ? String(props['aria-label']) : undefined)),
  );
  return (
    <button
      type="button"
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
      className={cn(buttonClass(variant), !children && 'w-11 px-0', className)}
    >
      {icon && <Icon name={icon} weight={iconWeight} />}
      {children}
    </button>
  );
}
