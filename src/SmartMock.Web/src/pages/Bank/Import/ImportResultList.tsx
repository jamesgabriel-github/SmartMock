/* What an import found (docs/05 section 5.6a): the summary with Save, the answer key, the questions with a tick
   box each, under their part's name, and the items that were skipped. */
import type { ImportResult, PaperQuestion } from '../../../api/imports'
import { useSaveDrafts } from '../../../api/sources'
import { useErrorToast } from '../../../api/useErrorToast'
import { Button } from '../../../components/Button'
import { Count } from '../../../components/Count'
import { cx } from '../../../components/cx'
import { Pill } from '../../../components/Pill'
import { useToast } from '../../../components/toastContext'
import { useLanguage } from '../../../i18n/languageContext'
import { htmlLang } from '../../../i18n/t'
import { answerFromLabel, answerText, formatLabel, importFlagLabel, importSkipLabel } from '../labels'
import { pickLabel, usePicked } from '../pick'
import { PickCard, SkippedList } from '../PickCard'

const warning = 'rounded-input bg-warn-soft px-3.5 py-2.5 text-[0.88rem] font-medium text-warn wrap-anywhere'

type ImportResultListProps = {
  bankId: number
  sourceId: number
  result: ImportResult
  /** "Typed or pasted text", or the file's name. */
  label: string
  /** The box has changed since these were found. */
  stale: boolean
  onSaved: () => void
  /** Goes back up to the box. */
  onFix: () => void
}

export function ImportResultList({ bankId, sourceId, result, label, stale, onSaved, onFix }: ImportResultListProps) {
  const { t, language } = useLanguage()
  const toast = useToast()
  const showError = useErrorToast()
  const save = useSaveDrafts(bankId, sourceId)
  const { questions, skipped, stats } = result
  const { picked, isPicked, toggle } = usePicked(questions.length)

  async function saveDrafts() {
    if (save.isPending) return
    try {
      const { created } = await save.mutateAsync(picked)
      toast(t(created === 1 ? 'gen.savedOne' : 'gen.saved', { n: created }))
      onSaved()
    } catch (error) {
      showError(error, ['indexes'])
    }
  }

  // Questions of one part that follow each other go under its name.
  const groups: { part: string; indexes: number[] }[] = []
  questions.forEach((question, index) => {
    const last = groups.at(-1)
    if (last && last.part === question.part) last.indexes.push(index)
    else groups.push({ part: question.part, indexes: [index] })
  })

  const unmatched = stats.keyUnmatched.length
  const matched = stats.keyEntries - unmatched
  const missing = stats.missingNumbers
  const loose = stats.looseChoicesAfter

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      {stale && <p className="rounded-input bg-warn-soft px-3.5 py-2.5 text-[0.88rem] font-medium text-warn">{t('import.stale')}</p>}

      {/* Pinned under the header, which is shorter on phones. */}
      <div className="sticky top-[calc(env(safe-area-inset-top,0px)+58px)] z-10 flex flex-wrap items-center justify-between gap-3 bg-bg py-2.5 phone:top-[calc(env(safe-area-inset-top,0px)+50px)]">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <Count n={stats.found} text={t(stats.found === 1 ? 'import.foundOne' : 'import.found')} />
          <span aria-hidden="true">·</span>
          <Count n={stats.withAnswers} text={t(stats.withAnswers === 1 ? 'import.withAnswersOne' : 'import.withAnswers')} />
          {/* One line on phones, so a long file name doesn't make the pinned bar tall. */}
          <span title={label} className="min-w-0 text-muted wrap-anywhere phone:max-w-full phone:truncate">
            · {label}
          </span>
        </p>
        <Button variant="primary" disabled={picked.length === 0 || save.isPending} onClick={() => void saveDrafts()}>
          {t('gen.save', { n: picked.length })}
        </Button>
      </div>

      <p
        className={cx(
          'rounded-input px-3.5 py-2.5 text-[0.9rem] wrap-anywhere',
          stats.keyFound ? 'bg-good-soft text-good' : 'bg-warn-soft text-warn',
        )}
      >
        {stats.keyFound ? (
          <>
            <Count n={matched} text={t(matched === 1 ? 'import.keyFoundOne' : 'import.keyFound')} />
            {unmatched > 0 && (
              <>
                {' '}
                {t(unmatched === 1 ? 'import.keyUnmatchedOne' : 'import.keyUnmatched', {
                  n: unmatched,
                  numbers: stats.keyUnmatched.join(', '),
                })}
              </>
            )}
          </>
        ) : (
          t('import.noKey')
        )}
      </p>

      {missing.length > 0 && (
        <p className={warning}>
          {t(missing.length === 1 ? 'import.missingOne' : 'import.missing', {
            numbers: missing.join(', '),
            // A missing number was passed over, so the one after it is in the text.
            next: missing.map((number) => number + 1).join(', '),
          })}
        </p>
      )}

      {loose.length > 0 && (
        <p className={warning}>{t(loose.length === 1 ? 'import.looseOne' : 'import.loose', { numbers: loose.join(', ') })}</p>
      )}

      {stats.truncated && (
        <p className={warning}>
          {t('import.truncated', { n: new Intl.NumberFormat(`${htmlLang[language]}-PH`).format(questions.length) })}
        </p>
      )}

      {groups.map((group) => (
        <section key={group.indexes[0]} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
          {group.part && (
            <h3 className="mt-2 font-body text-[0.82rem] font-bold tracking-[0.05em] text-muted uppercase">
              {group.part}
            </h3>
          )}
          <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
            {group.indexes.map((index) => (
              <ImportCard
                key={index}
                question={questions[index]}
                index={index}
                picked={isPicked(index)}
                onToggle={() => toggle(index)}
              />
            ))}
          </ul>
        </section>
      ))}

      {skipped.length > 0 && (
        <SkippedList
          title={t('import.skippedTitle')}
          items={skipped.map((skip, index) => ({
            key: index,
            reason: importSkipLabel(t, skip.reason),
            // The item's first line, after the number it starts with.
            text: `#${skip.number} · ${skip.excerpt.split('\n')[0].replace(/^\s*\d+\s*[.)]\s*/, '')}`,
          }))}
        />
      )}

      <Button variant="ghost" size="sm" className="justify-self-start" onClick={onFix}>
        {t('import.fix')}
      </Button>
    </div>
  )
}

type ImportCardProps = { question: PaperQuestion; index: number; picked: boolean; onToggle: () => void }

/** One question from the paper. */
function ImportCard({ question, ...card }: ImportCardProps) {
  const { t } = useLanguage()
  const objective = question.format === 'objective'
  const canBeMultipleChoice = objective && question.wrongOptions.length === 3
  const items = question.format === 'enumeration' && question.items.length > 0

  return (
    <PickCard
      {...card}
      prompt={question.prompt}
      pills={
        <>
          <span className="num text-[0.85rem] font-extrabold text-muted">#{question.number}</span>
          <Pill>{formatLabel(t, { format: question.format, canBeMultipleChoice })}</Pill>
          {question.flags.map((flag) => (
            <Pill key={flag} tone="warn" wrap>
              {importFlagLabel(t, flag, question)}
            </Pill>
          ))}
        </>
      }
    >
      {question.answer ? (
        <span className="block text-[0.9rem] wrap-anywhere">
          <span className={pickLabel}>{t(items ? 'question.items' : 'question.answer')}</span>
          {items ? question.items.join(' · ') : answerText(t, question)}
          {question.answerFrom && <span className="text-muted"> · {answerFromLabel(t, question.answerFrom)}</span>}
        </span>
      ) : (
        <span className="block text-[0.9rem] font-bold text-warn">{t('question.noAnswer')}</span>
      )}
      {objective && question.wrongOptions.length > 0 && (
        <span className="block text-[0.9rem] text-muted wrap-anywhere">
          <span className={pickLabel}>{t('question.wrongOptions')}</span>
          {question.wrongOptions.join(' · ')}
        </span>
      )}
    </PickCard>
  )
}
