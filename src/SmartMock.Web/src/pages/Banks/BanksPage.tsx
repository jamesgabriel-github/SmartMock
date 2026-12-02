import { EmptyState } from '../../components/EmptyState'
import { useT } from '../../i18n/languageContext'

/* A placeholder until Milestone 4. */
export function BanksPage() {
  const t = useT()

  return (
    <div className="grid gap-[22px]">
      <h1>{t('banks.title')}</h1>
      <EmptyState>{t('banks.placeholder')}</EmptyState>
    </div>
  )
}
