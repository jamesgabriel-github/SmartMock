import { errorText } from '../api/errorText'
import { useT } from '../i18n/languageContext'
import { Button } from './Button'

/** For when the app can't even find out who is signed in. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const t = useT()

  return (
    <main className="mx-auto grid max-w-[680px] justify-items-center gap-4 px-4 py-16 text-center">
      <p role="alert">{errorText(t, 'server_error')}</p>
      <Button variant="primary" onClick={onRetry}>
        {t('common.tryAgain')}
      </Button>
    </main>
  )
}
