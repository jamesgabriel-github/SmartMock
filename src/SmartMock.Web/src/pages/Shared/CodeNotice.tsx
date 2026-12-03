/* What a page under /s/:code shows when there's nothing more to do on it (docs/05 sections 5.8 and 5.10). */
import type { ReactNode } from 'react'
import { EmptyState } from '../../components/EmptyState'

type CodeNoticeProps = {
  /** Goes over the box, such as a crumb. */
  above?: ReactNode
  title: string
  text: string
  /** The way on, under the text. */
  action?: ReactNode
}

export function CodeNotice({ above, title, text, action }: CodeNoticeProps) {
  return (
    <div className="mx-auto grid w-full max-w-[680px] grid-cols-[minmax(0,1fr)] gap-[22px]">
      {above}
      <EmptyState>
        {/* It can take the place of the page after a button is pressed, so it's announced. */}
        <div role="alert" className="grid gap-1">
          <h1 className="font-body text-base font-bold tracking-normal text-ink">{title}</h1>
          <p>{text}</p>
        </div>
        {action && <div className="mt-3.5">{action}</div>}
      </EmptyState>
    </div>
  )
}
