import { useState, type ReactNode } from 'react'
import { Toast } from './Toast'
import { ToastContext } from './toastContext'

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)

  return (
    <ToastContext value={setMessage}>
      {children}
      <Toast message={message} onDismiss={() => setMessage(null)} />
    </ToastContext>
  )
}
