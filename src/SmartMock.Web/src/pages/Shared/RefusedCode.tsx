/* A code that opens nothing (docs/05 section 5.8): it doesn't work, or too many wrong ones have been tried. */
import { useMe } from '../../api/session'
import type { Refusal } from '../../api/sharing'
import { Crumb } from '../../components/Crumb'
import { useT } from '../../i18n/languageContext'
import { BackToStart } from './BackToStart'
import { CodeNotice } from './CodeNotice'

export function RefusedCode({ refusal }: { refusal: Refusal }) {
  const t = useT()
  const guest = !useMe().data
  const dead = refusal.kind === 'dead'

  return (
    <CodeNotice
      above={!guest && <Crumb to="/banks">{t('bank.crumb')}</Crumb>}
      title={t(dead ? 'shared.deadTitle' : 'shared.blockedTitle')}
      text={
        dead
          ? t('shared.deadText')
          : t(refusal.minutes === 1 ? 'shared.blockedTextOne' : 'shared.blockedText', { n: refusal.minutes })
      }
      action={guest && <BackToStart />}
    />
  )
}
