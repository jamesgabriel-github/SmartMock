import { useId, type RefObject } from 'react'
import { CrossIcon } from '../../components/icons'
import { useModalDialog } from '../../components/useModalDialog'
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
  const { dialogProps, title } = useModalDialog(onClose, returnFocusTo)
  const titleId = useId()
  const t = useT()

  return (
    <dialog {...dialogProps} aria-labelledby={titleId} className="sheet-dialog">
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
