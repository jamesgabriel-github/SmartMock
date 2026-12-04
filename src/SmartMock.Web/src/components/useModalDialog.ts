/* A native modal <dialog> that's mounted only while it's open: the page behind doesn't scroll, the focus
   starts on the title and goes back to the opener, and Escape or a tap outside closes it. */
import { useEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react'

export function useModalDialog(onClose: () => void, returnFocusTo: RefObject<HTMLElement | null>) {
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
      if (!dialog.current?.open) onClose()
    },
    // A tap on the dimmed page closes it, but only if the press began there too, so selecting text doesn't.
    onPointerDown: (event: PointerEvent) => {
      pressedOutside.current = event.target === dialog.current
    },
    onClick: (event: MouseEvent) => {
      if (pressedOutside.current && event.target === dialog.current) onClose()
    },
  }

  return { dialogProps, title }
}
