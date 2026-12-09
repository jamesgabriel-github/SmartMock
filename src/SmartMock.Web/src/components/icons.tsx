/* Inline SVG icons drawn the same as in the prototype. All are decorative: put the words next to them,
   or an aria-label on the button around them. Pass className to change the size. */
import type { ReactNode } from 'react'
import { cx } from './cx'

type IconProps = { className?: string }

function NavGlyph({ className = 'size-[19px]', children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      className={cx('flex-none', className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function HomeIcon(props: IconProps) {
  return (
    <NavGlyph {...props}>
      <path d="M3.5 11 12 4l8.5 7" />
      <path d="M6 9.5V20h12V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </NavGlyph>
  )
}

export function BanksIcon(props: IconProps) {
  return (
    <NavGlyph {...props}>
      <path d="M12 3.5 3 8l9 4.5L21 8z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 16 9 4.5 9-4.5" />
    </NavGlyph>
  )
}

export function ResultsIcon(props: IconProps) {
  return (
    <NavGlyph {...props}>
      <path d="M4 20h16" />
      <path d="M7 16.5V11" />
      <path d="M12 16.5V6" />
      <path d="M17 16.5v-3.5" />
    </NavGlyph>
  )
}

/** Start a test. */
export function PlayIcon(props: IconProps) {
  return (
    <NavGlyph {...props}>
      <path d="M8 5.2v13.6a.6.6 0 0 0 .9.5l10.6-6.8a.6.6 0 0 0 0-1L8.9 4.7a.6.6 0 0 0-.9.5z" fill="currentColor" />
    </NavGlyph>
  )
}

export function LogoIcon({ className = 'size-[30px]' }: IconProps) {
  return (
    <svg className={cx('flex-none', className)} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="2" width="28" height="28" rx="9" fill="var(--ink)" />
      <circle cx="11" cy="12" r="3.2" fill="var(--hl-0)" />
      <circle cx="21" cy="12" r="3" fill="none" stroke="var(--bg)" strokeWidth="2" />
      <circle cx="11" cy="21" r="3" fill="none" stroke="var(--bg)" strokeWidth="2" />
      <circle cx="21" cy="21" r="3.2" fill="var(--hl-1)" />
    </svg>
  )
}

/** Day streak and "in a row". */
export function FlameIcon({ lit = false, className = 'size-[22px]' }: IconProps & { lit?: boolean }) {
  return (
    <svg className={cx('flex-none', lit ? 'text-flame' : 'text-muted', className)} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2c1 3.5-1.5 5-1.5 7.5 0 1.4 1 2.5 2.2 2.5 1.5 0 2.3-1.2 2.3-2.8 2 1.6 3.5 4 3.5 6.6C18.5 19.6 15.6 22 12 22s-6.5-2.4-6.5-6.2C5.5 10.5 10.5 8 12 2z"
        fill="currentColor"
      />
    </svg>
  )
}

/** Draws itself in with a stroke animation. */
export function CheckIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={cx('check-draw flex-none', className)} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CrossIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={cx('flex-none', className)} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/** Read aloud. */
export function SpeakerIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={cx('flex-none', className)} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 8h3l4-3v10l-4-3H3z" fill="currentColor" />
      <path d="M13 7a4 4 0 010 6M15 5a7 7 0 010 10" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

/** Speak answer. */
export function MicIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={cx('flex-none', className)} viewBox="0 0 20 20" aria-hidden="true">
      <rect x="7" y="2" width="6" height="10" rx="3" fill="currentColor" />
      <path d="M4.5 9.5a5.5 5.5 0 0011 0M10 15v3" stroke="currentColor" fill="none" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function ShareIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg className={cx('flex-none', className)} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="5" cy="10" r="2.4" fill="currentColor" />
      <circle cx="15" cy="4.5" r="2.4" fill="currentColor" />
      <circle cx="15" cy="15.5" r="2.4" fill="currentColor" />
      <path d="M7 9l6-3.4M7 11l6 3.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

/** Upload a file. */
export function UploadIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={cx('flex-none', className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 16V4m0 0L7 9m5-5 5 5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  )
}

/** Stays on this device. */
export function LockIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={cx('flex-none', className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

/** The share-code box. */
export function CodeIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={cx('flex-none', className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M10 4 8 20M16 4l-2 16M4.5 9h15M4 15h15" />
    </svg>
  )
}

/** A checklist: pick several. */
export function SelectIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={cx('flex-none', className)}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2.5" y="2.5" width="6" height="6" rx="1.6" />
      <path d="M4 5.6l1.2 1.2L7.4 4.4" />
      <rect x="2.5" y="11.5" width="6" height="6" rx="1.6" />
      <path d="M11.5 5.5h6M11.5 14.5h6" />
    </svg>
  )
}

export function TrashIcon({ className = 'size-4' }: IconProps) {
  return (
    <svg
      className={cx('flex-none', className)}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3.5 5.5h13M8 5.5V3.8h4v1.7M5.2 5.5l.9 11h7.8l.9-11M8.5 8.5v5.5M11.5 8.5v5.5" />
    </svg>
  )
}
