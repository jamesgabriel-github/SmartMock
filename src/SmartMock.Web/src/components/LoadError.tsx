import { errorText } from '../api/errorText'
import { useT } from '../i18n/languageContext'
import { Button } from './Button'

/** For something that wouldn't load: what went wrong, and Try again. */
export function LoadError({ code = 'server_error', onRetry }: { code?: string | null; onRetry: () => void }) {
  const t = useT()

  return (
    <div className="grid justify-items-center gap-4 py-8 text-center">
      <p role="alert">{errorText(t, code)}</p>
      <Button variant="primary" onClick={onRetry}>
        {t('common.tryAgain')}
      </Button>
    </div>
  )
}
