/* "Your answers": every question with how it went. Right and wrong never rely on color alone. */
import { useState } from 'react'
import type { ResultItem } from '../../api/attempts'
import { cx } from '../../components/cx'
import { Excerpt } from '../../components/Excerpt'
import { CheckIcon, CrossIcon } from '../../components/icons'
import { useT } from '../../i18n/languageContext'
import type { MessageKey, Translate } from '../../i18n/t'
import { verdictOf, type Verdict } from '../TakeTest/verdict'
import { runAsLabel } from './labels'

export function Answers({ items }: { items: ResultItem[] }) {
  const t = useT()
  const [mistakes, setMistakes] = useState(false)
  const shown = mistakes ? items.filter((item) => item.score < 1) : items

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-3" aria-labelledby="your-answers">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 id="your-answers">{t('result.answers')}</h2>
        <label className="inline-flex cursor-pointer items-center gap-2 text-[0.9rem] font-semibold phone:min-h-11">
          <input type="checkbox" checked={mistakes} onChange={(e) => setMistakes(e.target.checked)} />
          {t('result.onlyMistakes')}
        </label>
      </div>
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {shown.map((item, i) => (
          <Row key={item.position} item={item} delay={Math.min(i, 10) * 40} />
        ))}
      </ol>
    </section>
  )
}

const marks: Record<Verdict, { color: string; label: MessageKey }> = {
  right: { color: 'bg-good', label: 'result.right' },
  partly: { color: 'bg-warn', label: 'result.partly' },
  wrong: { color: 'bg-bad', label: 'result.wrong' },
}

const small = 'text-[0.7rem] font-bold tracking-[0.08em] text-muted uppercase'

function Row({ item, delay }: { item: ResultItem; delay: number }) {
  const t = useT()
  const verdict = verdictOf(item)
  const { color, label } = marks[verdict]

  return (
    <li
      data-verdict={verdict}
      className={cx(
        'grid animate-pop-in grid-cols-[32px_minmax(0,1fr)] gap-3 rounded-card border-[1.5px] bg-surface p-[15px]',
        verdict === 'wrong' ? 'border-bad/35' : 'border-line',
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <span
        role="img"
        aria-label={t(label)}
        className={cx('grid size-8 place-items-center rounded-full font-extrabold text-on-accent', color)}
      >
        {verdict === 'right' ? <CheckIcon className="size-[17px]" /> : verdict === 'partly' ? '½' : <CrossIcon className="size-[17px]" />}
      </span>
      <div className="grid min-w-0 gap-[7px] wrap-anywhere">
        <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="num font-bold">{item.position}.</span>
          <span className="on-highlight rounded-full px-[9px] py-[3px] text-[0.68rem] font-extrabold tracking-[0.09em] uppercase">
            {t(runAsLabel[item.runAs])}
          </span>
          {verdict === 'partly' && (
            <span className="text-[0.84rem] text-muted">
              {t('result.items', { hit: item.hit ?? 0, total: item.total ?? 0 })}
            </span>
          )}
        </p>
        <h3 className="font-body text-base text-wrap whitespace-pre-line">{item.prompt}</h3>
        <div className="grid gap-0.5 text-[0.92rem]">
          <p>
            <span className={small}>{t('result.yourAnswer')}</span>{' '}
            <span className={cx(item.score === 0 && 'text-muted line-through decoration-bad decoration-2')}>
              {yourText(t, item)}
            </span>
          </p>
          {verdict !== 'right' && (
            <p>
              <span className={small}>{t('result.correct')}</span> <b>{correctText(t, item)}</b>
            </p>
          )}
        </div>
        {item.explanation && (
          <p className="rounded-input bg-accent-soft px-3.5 py-2.5 text-[0.9rem] whitespace-pre-line">{item.explanation}</p>
        )}
        {item.sourceExcerpt && <Excerpt text={item.sourceExcerpt} />}
      </div>
    </li>
  )
}

/** True and False are the app's words; everything else is what was written. */
const answerWord = (t: Translate, item: ResultItem, answer: string) =>
  item.runAs === 'trueFalse' ? t(answer === 'False' ? 'answer.false' : 'answer.true') : answer

function yourText(t: Translate, item: ResultItem) {
  const text =
    item.runAs === 'enumeration'
      ? (item.yourItems ?? []).filter((entry) => entry.trim()).join('; ')
      : item.yourAnswer && answerWord(t, item, item.yourAnswer)
  return text || t('result.blank')
}

function correctText(t: Translate, item: ResultItem) {
  return item.runAs === 'enumeration' ? (item.correctItems ?? []).join('; ') : answerWord(t, item, item.correctAnswer)
}
