import { useEffect, useId, useRef, type RefObject } from 'react'
import { CrossIcon } from '../../components/icons'
import { useT } from '../../i18n/languageContext'
import { AuthForm } from './AuthForm'
import { authTitle, type AuthMode } from './validate'

type AuthSheetProps = {
  mode: AuthMode
  onModeChange: (mode: AuthMode) => void
  onClose: () => void
  /** Gets focus back when the panel closes. */
  returnFocusTo: RefObject<HTMLButtonElement | null>
}

/** Phones: the form in a native modal dialog that slides up from the bottom. Mounted only while open. */
export function AuthSheet({ mode, onModeChange, onClose, returnFocusTo }: AuthSheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const pressedOutside = useRef(false)
  const titleId = useId()
  const t = useT()

  useEffect(() => {
    const panel = dialog.current!
    const opener = returnFocusTo.current
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = 'hidden' // the page behind doesn't scroll
    panel.showModal()
    // The title, not a field, so the on-screen keyboard doesn't cover the panel as it opens.
    title.current?.focus()
    return () => {
      if (panel.open) panel.close()
      root.style.overflow = overflow
      if (opener?.isConnected) opener.focus()
    }
  }, [returnFocusTo])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="sheet-dialog"
      // Escape closes the dialog by itself. (A late event from an earlier close is ignored if it's open again.)
      onClose={() => {
        if (!dialog.current?.open) onClose()
      }}
      // A tap on the dimmed page closes it, but only if the press began there too, so selecting text doesn't.
      onPointerDown={(e) => {
        pressedOutside.current = e.target === dialog.current
      }}
      onClick={(e) => {
        if (pressedOutside.current && e.target === dialog.current) onClose()
      }}
    >
      <AuthForm
        mode={mode}
        onModeChange={onModeChange}
        className="w-full gap-3 overflow-auto overscroll-contain rounded-t-sheet px-[18px] pt-2 pb-[calc(18px+env(safe-area-inset-bottom,0px))] shadow-float"
        head={
          <>
            <div aria-hidden="true" className="mx-auto mb-0.5 h-[5px] w-10 rounded-full bg-line" />
            <div className="flex items-center justify-between gap-3">
              <h2 id={titleId} ref={title} tabIndex={-1} className="outline-none">
                {t(authTitle[mode])}
              </h2>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={onClose}
                className="-my-1 -mr-1.5 grid size-11 flex-none cursor-pointer place-items-center rounded-full bg-sunk text-muted hover:bg-line hover:text-ink"
              >
                <CrossIcon />
              </button>
            </div>
          </>
        }
      />
    </dialog>
  )
}
