import { useNavigate } from 'react-router'
import { CodeForm } from '../../components/CodeForm'
import { useT } from '../../i18n/languageContext'

/** "Got a code from a classmate?", which opens the shared bank's preview. */
export function OpenSharedForm() {
  const t = useT()
  const navigate = useNavigate()

  return (
    <CodeForm
      label={t('banks.codeLabel')}
      button={t('banks.open')}
      onCode={(code) => void navigate(`/s/${code}`)}
      className="rounded-card border-[1.5px] border-dashed border-line bg-surface px-3.5 py-3"
    />
  )
}
