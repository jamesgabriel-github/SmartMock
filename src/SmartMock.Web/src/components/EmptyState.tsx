import type { ReactNode } from 'react'

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-card border-2 border-dashed border-line p-8 text-center text-muted">{children}</div>
}
