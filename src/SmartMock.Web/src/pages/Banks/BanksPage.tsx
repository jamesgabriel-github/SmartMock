/* Question banks (docs/05 section 5.3). */
import { useBanks } from '../../api/banks'
import { EmptyState } from '../../components/EmptyState'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'
import { BankCard } from './BankCard'
import { NewBankForm } from './NewBankForm'
import { OpenSharedForm } from './OpenSharedForm'

export function BanksPage() {
  const t = useT()
  const banks = useBanks()

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[22px]">
      <div>
        <h1>{t('banks.title')}</h1>
        <p className="mt-1.5 text-muted">{t('banks.sub')}</p>
      </div>
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 [@media(width<=820px)]:grid-cols-[minmax(0,1fr)]">
        <NewBankForm />
        <OpenSharedForm />
      </div>
      {banks.data ? (
        banks.data.length === 0 ? (
          <EmptyState>{t('banks.empty')}</EmptyState>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(310px,100%),1fr))] gap-4">
            {banks.data.map((bank, index) => (
              <BankCard key={bank.id} bank={bank} index={index} />
            ))}
          </ul>
        )
      ) : (
        banks.isError && <LoadError onRetry={() => void banks.refetch()} />
      )}
    </div>
  )
}
