/* Practice: what the check said. Right and wrong never rely on color alone. */
import type { Check, TestItem } from '../../api/attempts'
import { CheckIcon, CrossIcon } from '../../components/icons'
import { cx } from '../../components/cx'
import { Excerpt } from '../../components/Excerpt'
import { useT } from '../../i18n/languageContext'
import type { MessageKey } from '../../i18n/t'
import { verdictOf, type Verdict } from './verdict'

const cheers: readonly MessageKey[] = ['test.cheer1', 'test.cheer2', 'test.cheer3', 'test.cheer4', 'test.cheer5', 'test.cheer6']

const boxes: Record<Verdict, string> = {
  right: 'border-good bg-good-soft',
  partly: 'border-warn bg-warn-soft',
  wrong: 'border-bad bg-bad-soft',
}

const titles: Record<Verdict, string> = { right: 'text-good', partly: 'text-warn', wrong: 'text-bad' }

const marks: Record<Verdict, string> = { right: 'bg-good', partly: 'bg-warn', wrong: 'bg-bad' }

export function Feedback({ item, check }: { item: TestItem; check: Check }) {
  const t = useT()
  const verdict = verdictOf(check)
  const correct =
    item.runAs === 'enumeration'
      ? (check.correctItems ?? []).join('; ')
      : item.runAs === 'trueFalse'
        ? t(check.correctAnswer === 'False' ? 'answer.false' : 'answer.true')
        : check.correctAnswer

  return (
    <div className={cx('grid animate-pop-in gap-2 rounded-card border-2 p-4', boxes[verdict])}>
      <p className={cx('flex items-center gap-2.5 font-display text-[1.15rem] font-bold', titles[verdict])}>
        <span
          aria-hidden="true"
          className={cx('grid size-8 flex-none place-items-center rounded-full text-on-accent', marks[verdict])}
        >
          {verdict === 'right' ? <CheckIcon className="size-[18px]" /> : verdict === 'partly' ? '½' : <CrossIcon className="size-[18px]" />}
        </span>
        <span className="min-w-0 wrap-anywhere">
          {verdict === 'right'
            ? t(cheers[(check.position - 1) % cheers.length])
            : verdict === 'partly'
              ? t('test.partly', { hit: check.hit ?? 0, total: check.total ?? 0 })
              : t('test.notQuite')}
        </span>
      </p>
      {verdict !== 'right' && (
        <p className="wrap-anywhere">
          <span className="text-[0.84rem] text-muted">{t('test.correctAnswer')}</span> <b>{correct}</b>
        </p>
      )}
      {(check.matchedBy === 'alternate' || check.matchedBy === 'typo') && (
        <p className="text-[0.84rem] text-muted wrap-anywhere">{t('test.counted', { answer: check.correctAnswer })}</p>
      )}
      {check.explanation && (
        <p className="rounded-input bg-surface px-3 py-2 text-[0.9rem] whitespace-pre-line wrap-anywhere">{check.explanation}</p>
      )}
      {check.sourceExcerpt && <Excerpt text={check.sourceExcerpt} />}
    </div>
  )
}
