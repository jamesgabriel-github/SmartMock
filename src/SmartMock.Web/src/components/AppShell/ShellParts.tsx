/* What the signed-in shell and the guest shell are both built from. */
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { cx } from '../cx'
import { LogoIcon } from '../icons'

export function ShellHeader({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-20 border-b border-line bg-bg/85 backdrop-blur-[10px]">
      <div
        className={cx(
          'mx-auto flex max-w-[1040px] items-center pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]',
          className,
        )}
      >
        {children}
      </div>
    </header>
  )
}

type BrandProps = {
  /** Where the logo goes. Without it, it isn't a link. */
  to?: string
  label?: string
  /** For hiding the word where there's no room for it. */
  wordClassName: string
}

export function Brand({ to, label, wordClassName }: BrandProps) {
  const style = 'flex items-center gap-[9px] font-display text-[1.05rem] font-bold tracking-tight'
  const brand = (
    <>
      <LogoIcon />
      <span className={wordClassName}>SmartMock</span>
    </>
  )

  return to === undefined ? (
    <div className={style}>{brand}</div>
  ) : (
    <Link to={to} aria-label={label} className={style}>
      {brand}
    </Link>
  )
}

export function ShellMain({ className, children }: { className?: string; children: ReactNode }) {
  const { pathname } = useLocation()

  return (
    <main
      className={cx(
        'mx-auto max-w-[1040px] pt-7 pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]',
        className,
      )}
    >
      <div key={pathname} className="animate-view-in">
        {children}
      </div>
    </main>
  )
}
