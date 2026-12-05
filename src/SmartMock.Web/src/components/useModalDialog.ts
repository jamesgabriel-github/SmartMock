/* A native modal <dialog> that's mounted only while it's open: the page behind doesn't scroll, the focus
   starts on the title and goes back to the opener, and Escape or a tap outside closes it, unless it's held
   open. */
import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject, type SyntheticEvent } from 'react'

export function useModalDialog(onClose: () => void, returnFocusTo: RefObject<HTMLElement | null>, held = false) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const pressedOutside = useRef(false)

  useEffect(() => {
    const panel = dialog.current!
    const opener = returnFocusTo.current
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = 'hidden'
    panel.showModal()
    // The title, not a field, so the on-screen keyboard doesn't cover the panel as it opens.
    title.current?.focus()
    return () => {
      if (panel.open) panel.close()
      root.style.overflow = overflow
      if (opener?.isConnected) opener.focus()
    }
  }, [returnFocusTo])

  const dialogProps = {
    ref: dialog,
    // Escape closes the dialog by itself. (A late event from an earlier close is ignored if it's open again.)
    onClose: () => {
      const panel = dialog.current
      if (panel?.open) return
      // A browser may close a held dialog anyway, such as on a second Escape. It opens again.
      if (held && panel?.isConnected) panel.showModal()
      else onClose()
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (held && event.key === 'Escape') event.preventDefault()
    },
    // The phone's Back gesture and other ways of asking it to close.
    onCancel: (event: SyntheticEvent) => {
      if (held) event.preventDefault()
    },
    // A tap on the dimmed page closes it, but only if the press began there too, so selecting text doesn't.
    onPointerDown: (event: PointerEvent) => {
      pressedOutside.current = event.target === dialog.current
    },
    onClick: (event: MouseEvent) => {
      if (!held && pressedOutside.current && event.target === dialog.current) onClose()
    },
  }

  return { dialogProps, title }
}
