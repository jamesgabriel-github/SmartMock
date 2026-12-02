import { Crumb } from '../../components/Crumb'
import { EmptyState } from '../../components/EmptyState'
import { useT } from '../../i18n/languageContext'

/* A placeholder until the screen for taking a test is built (Milestone 8, step 2). */
export function TakeTestPage() {
  const t = useT()

  return (
    <div className="grid gap-[22px]">
      <Crumb to="/banks">{t('bank.crumb')}</Crumb>
      <EmptyState>{t('test.placeholder')}</EmptyState>
    </div>
  )
}
