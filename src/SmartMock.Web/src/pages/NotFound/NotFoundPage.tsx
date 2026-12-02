import { useNavigate } from 'react-router'
import { errorText } from '../../api/errorText'
import { useMe } from '../../api/session'
import { AppShell } from '../../components/AppShell/AppShell'
import { Button } from '../../components/Button'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { useT } from '../../i18n/languageContext'
import { panelClosed } from '../../routing/paths'

/** Also shown inside a page, for another user's bank or one that's gone. */
export function NotFound({ signedIn }: { signedIn: boolean }) {
  const navigate = useNavigate()
  const t = useT()

  return (
    <div className="grid justify-items-center gap-4 px-4 py-16 text-center">
      <h1>{errorText(t, 'not_found')}</h1>
      <Button
        variant="primary"
        onClick={() => void (signedIn ? navigate('/') : navigate('/login', { state: panelClosed }))}
      >
        {signedIn ? t('notFound.goHome') : t('notFound.goStart')}
      </Button>
    </div>
  )
}

export function NotFoundPage() {
  const me = useMe()
  if (me.isPending) return null

  return me.data ? (
    <AppShell>
      <NotFound signedIn />
    </AppShell>
  ) : (
    <main className="relative min-h-svh pt-6">
      <LanguageSwitch className="absolute top-3 right-[max(16px,env(safe-area-inset-right,0px))]" />
      <NotFound signedIn={false} />
    </main>
  )
}
