import { useToast } from '../components/toastContext'
import { useT } from '../i18n/languageContext'
import { ApiError } from './client'
import { errorCode, errorText } from './errorText'

/** Says in a toast why a change failed. For a field problem, pass the fields in the order to look. */
export function useErrorToast() {
  const t = useT()
  const toast = useToast()

  return (error: unknown, fields: readonly string[] = []) => {
    // A 401 goes to log in, which says enough.
    if (error instanceof ApiError && error.status === 401) return
    toast(errorText(t, errorCode(error, fields)))
  }
}
