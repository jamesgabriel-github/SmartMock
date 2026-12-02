import { LoadError } from './LoadError'

/** For when the app can't even find out who is signed in. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="mx-auto max-w-[680px] px-4 py-8">
      <LoadError onRetry={onRetry} />
    </main>
  )
}
