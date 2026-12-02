import { useEffect, useId, useRef } from 'react'
import { Button } from './Button'

type InlineConfirmProps = {
  question: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/** Takes the place of the action buttons. Used instead of window.confirm. */
export function InlineConfirm({ question, confirmLabel, cancelLabel, onConfirm, onCancel }: InlineConfirmProps) {
  const questionId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  // The button that was pressed is gone, so focus moves here, to the safe choice.
  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  return (
    <div
      role="alertdialog"
      aria-labelledby={questionId}
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-bad-soft px-3 py-2 text-[0.88rem] font-medium text-ink"
    >
      {/* A bank name in the question can be one very long word. */}
      <span id={questionId} className="min-w-0 wrap-anywhere">
        {question}
      </span>
      <div className="flex items-center gap-2">
        <Button variant="danger" size="sm" onClick={onConfirm}>
          {confirmLabel}
        </Button>
        <Button ref={cancelRef} variant="ghost" size="sm" onClick={onCancel}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  )
}
