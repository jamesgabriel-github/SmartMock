/* A bar for each way of running that was in the test. */
import type { TestResult } from '../../api/attempts'
import { useLanguage } from '../../i18n/languageContext'
import { runAsLabel } from './labels'
import { scoreText } from './numbers'

export function Breakdown({ types }: { types: TestResult['byType'] }) {
  const { t, language } = useLanguage()
  const share = (got: number, of: number) => `${Math.round((got / of) * 100)}%`

  return (
    <ul aria-label={t('result.byType')} className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
      {types.map(({ runAs, got, of }) => (
        <li key={runAs} className="grid content-start gap-2 rounded-card border border-line bg-surface px-3.5 py-3">
          <div className="flex justify-between gap-3 text-[0.88rem] font-bold">
            <span className="min-w-0 wrap-anywhere">{t(runAsLabel[runAs])}</span>
            <span className="num">
              {scoreText(got, language, 1)}/{of}
            </span>
          </div>
          <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-sunk">
            <div className="h-full origin-left animate-grow-x rounded-full bg-accent" style={{ width: share(got, of) }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
