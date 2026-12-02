import { useNavigate } from 'react-router'
import { errorText } from '../../api/errorText'
import { useMe } from '../../api/session'
import { AppShell } from '../../components/AppShell/AppShell'
import { Button } from '../../components/Button'
import { panelClosed } from '../../routing/paths'

function NotFound({ signedIn }: { signedIn: boolean }) {
  const navigate = useNavigate()

  return (
    <div className="grid justify-items-center gap-4 px-4 py-16 text-center">
      <h1>{errorText('not_found')}</h1>
      <Button
        variant="primary"
        onClick={() => void (signedIn ? navigate('/') : navigate('/login', { state: panelClosed }))}
      >
        {signedIn ? 'Go to Home' : 'Go to the start page'}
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
    <NotFound signedIn={false} />
  )
}
