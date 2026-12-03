/* A guest's way out of a code that no longer opens anything. */
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { useT } from '../../i18n/languageContext'
import { panelClosed } from '../../routing/paths'

export function BackToStart() {
  const t = useT()
  const navigate = useNavigate()

  return <Button onClick={() => void navigate('/login', { state: panelClosed })}>{t('shared.backToStart')}</Button>
}
