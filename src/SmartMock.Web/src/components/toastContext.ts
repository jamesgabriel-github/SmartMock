import { createContext, useContext } from 'react'

export const ToastContext = createContext<(message: string) => void>(() => {})

/** Shows a toast from anywhere in the app. */
export const useToast = () => useContext(ToastContext)
