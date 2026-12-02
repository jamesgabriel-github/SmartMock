import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** The small back link at the top left of a page. */
export function Crumb({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 justify-self-start rounded-full border-[1.5px] border-line bg-surface py-[7px] pr-[15px] pl-3 text-[0.9rem] font-bold transition-[translate,border-color] duration-150 ease-soft hover:-translate-x-0.5 hover:border-ink phone:min-h-11"
    >
      <span aria-hidden="true">←</span>
      {children}
    </Link>
  )
}
