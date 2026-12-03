/* A code that opens nothing (docs/05 section 5.8): it doesn't work, or too many wrong ones have been tried. */
import { useNavigate } from 'react-router'
import { useMe } from '../../api/session'
import type { Refusal } from '../../api/sharing'
import { Button } from '../../components/Button'
import { Crumb } from '../../components/Crumb'
import { EmptyState } from '../../components/EmptyState'
import { useT } from '../../i18n/languageContext'
import { panelClosed } from '../../routing/paths'

export function RefusedCode({ refusal }: { refusal: Refusal }) {
  const t = useT()
  const navigate = useNavigate()
  const guest = !useMe().data
  const dead = refusal.kind === 'dead'

  return (
    <div className="mx-auto grid w-full max-w-[680px] grid-cols-[minmax(0,1fr)] gap-[22px]">
      {!guest && <Crumb to="/banks">{t('bank.crumb')}</Crumb>}
      <EmptyState>
        {/* It can take the place of the page after a button is pressed, so it's announced. */}
        <div role="alert" className="grid gap-1">
          <h1 className="font-body text-base font-bold tracking-normal text-ink">
            {t(dead ? 'shared.deadTitle' : 'shared.blockedTitle')}
          </h1>
          <p>
            {dead
              ? t('shared.deadText')
              : t(refusal.minutes === 1 ? 'shared.blockedTextOne' : 'shared.blockedText', { n: refusal.minutes })}
          </p>
        </div>
        {guest && (
          <Button className="mt-3.5" onClick={() => void navigate('/login', { state: panelClosed })}>
            {t('shared.backToStart')}
          </Button>
        )}
      </EmptyState>
    </div>
  )
}
