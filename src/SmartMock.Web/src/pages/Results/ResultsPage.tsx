import { EmptyState } from '../../components/EmptyState'
import { useT } from '../../i18n/languageContext'

/* A placeholder until Milestone 8. */
export function ResultsPage() {
  const t = useT()

  return (
    <div className="grid gap-[22px]">
      <h1>{t('results.title')}</h1>
      <EmptyState>{t('results.empty')}</EmptyState>
    </div>
  )
}
