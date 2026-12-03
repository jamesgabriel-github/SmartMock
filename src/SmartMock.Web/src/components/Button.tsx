import type { ComponentProps } from 'react'
import { cx } from './cx'

export type ButtonVariant =
  | 'default'
  | 'primary'
  | 'accent-outline'
  | 'ink'
  | 'ghost-ink'
  | 'ghost'
  | 'danger-text'
  | 'danger'
  | 'listening'
export type ButtonSize = 'sm' | 'normal' | 'big'

const base =
  'inline-flex cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-full border-[1.5px] font-bold ' +
  'transition-[translate,scale,box-shadow,background-color,border-color,color] duration-150 ease-soft phone:min-h-11 ' +
  'enabled:hover:-translate-y-px enabled:active:translate-y-px enabled:active:scale-[0.98] ' +
  'disabled:cursor-not-allowed disabled:opacity-42'

const variants: Record<ButtonVariant, string> = {
  default: 'border-line bg-surface text-ink enabled:hover:border-muted enabled:hover:shadow-raised',
  primary:
    'border-accent bg-accent text-on-accent shadow-edge enabled:hover:shadow-edge-hover enabled:active:shadow-edge-press',
  'accent-outline': 'border-accent bg-surface text-accent enabled:hover:shadow-raised',
  ink: 'border-on-hl bg-on-hl text-on-ink enabled:hover:shadow-raised',
  'ghost-ink': 'border-on-hl/35 bg-transparent text-on-hl enabled:hover:border-on-hl enabled:hover:bg-on-hl/6',
  ghost: 'border-transparent bg-transparent text-muted enabled:hover:border-line enabled:hover:text-ink',
  'danger-text': 'border-transparent bg-transparent text-bad enabled:hover:border-line',
  danger: 'border-bad bg-bad text-on-accent enabled:hover:shadow-raised',
  // The microphone while it's on.
  listening: 'animate-pulse-ring border-bad bg-bad-soft text-bad',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'px-3 py-[5px] text-[0.8rem]',
  normal: 'px-4 py-2 text-[0.88rem]',
  big: 'px-[22px] py-3 text-[0.98rem] phone:whitespace-normal phone:text-center',
}

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({ variant = 'default', size = 'normal', type = 'button', className, ...props }: ButtonProps) {
  return <button type={type} className={cx(base, variants[variant], sizes[size], className)} {...props} />
}
