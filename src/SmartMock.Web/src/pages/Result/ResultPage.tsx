import { Crumb } from '../../components/Crumb'
import { EmptyState } from '../../components/EmptyState'
import { useT } from '../../i18n/languageContext'

/* A placeholder until the results page is built (Milestone 8, step 3). */
export function ResultPage() {
  const t = useT()

  return (
    <div className="grid gap-[22px]">
      <Crumb to="/results">{t('result.crumb')}</Crumb>
      <EmptyState>{t('result.placeholder')}</EmptyState>
    </div>
  )
}
