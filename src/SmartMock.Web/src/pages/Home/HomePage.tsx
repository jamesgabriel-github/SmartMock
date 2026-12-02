import { EmptyState } from '../../components/EmptyState'
import { useT } from '../../i18n/languageContext'

/* A placeholder until Milestone 9. */
export function HomePage() {
  const t = useT()

  return (
    <div className="grid gap-[22px]">
      <h1>{t('home.title')}</h1>
      <EmptyState>{t('home.placeholder')}</EmptyState>
    </div>
  )
}
