/* A few of your banks on Home, newest first, each with its best score. */
import { useId } from 'react'
import { Link, useNavigate } from 'react-router'
import type { BankSummary } from '../../api/banks'
import { Button } from '../../components/Button'
import { Count } from '../../components/Count'
import { cx } from '../../components/cx'
import { Ring } from '../../components/Ring'
import { useT } from '../../i18n/languageContext'

const SHOWN = 6

export function YourBanks({ banks }: { banks: BankSummary[] }) {
  const t = useT()
  const navigate = useNavigate()
  const title = useId()

  return (
    <section aria-labelledby={title} className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={title}>{t('home.banks')}</h2>
        <Button size="sm" onClick={() => void navigate('/banks')}>
          {t('home.manage')}
        </Button>
      </div>
      {banks.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(210px,100%),1fr))] gap-3">
          {banks.slice(0, SHOWN).map((bank) => (
            <li key={bank.id} className="grid min-w-0">
              <Link
                to={`/banks/${bank.id}`}
                className={cx(
                  `hue-${bank.hue}`,
                  'on-highlight grid min-w-0 content-between gap-3.5 rounded-2xl border-2 border-on-hl px-4 py-3.5',
                  'transition-[translate,rotate,box-shadow] duration-200 ease-soft hover:-translate-x-0.5 hover:-translate-y-0.5 hover:-rotate-[0.6deg] hover:shadow-[4px_4px_0_var(--on-hl)]',
                )}
              >
                <span className="font-display text-[0.98rem] leading-tight font-bold wrap-anywhere">{bank.name}</span>{' '}
                <span className="flex items-center justify-between gap-2 text-[0.88rem] font-semibold">
                  <Count n={bank.readyCount} text={t('banks.readyCount')} />{' '}
                  <Ring
                    value={bank.bestPercent}
                    label={bank.bestPercent === null ? t('ring.none') : t('ring.best', { n: bank.bestPercent })}
                    size={44}
                    stroke={5}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
