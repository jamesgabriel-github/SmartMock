import { useEffect, useEffectEvent } from 'react'

export const TOAST_MS = 2600

type ToastProps = {
  /** The message to show, or null for none. */
  message: string | null
  onDismiss: () => void
}

/** A dark pill at the bottom center. Keep it mounted, so screen readers hear each new message. */
export function Toast({ message, onDismiss }: ToastProps) {
  const dismiss = useEffectEvent(onDismiss)

  useEffect(() => {
    if (message === null) return
    const timer = setTimeout(() => dismiss(), TOAST_MS)
    return () => clearTimeout(timer)
  }, [message])

  return (
    <div
      role="status"
      data-toast
      className="pointer-events-none fixed inset-x-4 bottom-[calc(22px+env(safe-area-inset-bottom,0px))] z-50 flex justify-center"
    >
      {message !== null && (
        <div className="animate-toast-in rounded-full bg-ink px-[18px] py-[11px] text-[0.9rem] font-semibold text-bg shadow-float">
          {message}
        </div>
      )}
    </div>
  )
}
