/* Taking a test (docs/05 section 5.10). It talks to the server only through its adapter, so a guest's test
   uses it too. The answers typed but not yet checked or submitted live here and nowhere else. */
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { AnswerInput, Check, Test, TestItem } from '../../api/attempts'
import { ApiError } from '../../api/client'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { cx } from '../../components/cx'
import { Figures } from '../../components/Figures'
import { FlameIcon } from '../../components/icons'
import { InlineConfirm } from '../../components/InlineConfirm'
import { useT } from '../../i18n/languageContext'
import type { MessageKey } from '../../i18n/t'
import { AnswerArea } from './AnswerArea'
import { draftFor, pickByKey, toAnswer, type Draft } from './answers'
import { Feedback } from './Feedback'
import { Navigator, type SegmentState } from './Navigator'
import { stopSpeaking } from './speech'
import { clockText, useSecondsLeft } from './useSecondsLeft'
import { verdictOf, type Verdict } from './verdict'
import { VoiceBar } from './VoiceBar'

export type TestAdapter = {
  /** Practice: grades one answer. Null when the test turns out to be over, and its page now says so. */
  check: (answer: AnswerInput) => Promise<Check | null>
  /** Finishes the test and moves on to the result. */
  submit: (answers: AnswerInput[], timedOut: boolean) => Promise<void>
  /** Throws the test away and moves back to where it came from. */
  leave: () => Promise<void>
}

type RunnerProps = {
  test: Test
  /** The Date.now() time the test was read, which is what its seconds left count from. */
  loadedAt: number
  adapter: TestAdapter
}

/** The one thing being sent to the server. */
type Work = 'check' | 'finish' | 'leave' | null

const replaced = <T,>(list: T[], index: number, value: T) => list.map((old, i) => (i === index ? value : old))

const borders: Record<Verdict, string> = { right: 'border-good', partly: 'border-warn', wrong: 'border-bad' }

/** The sheet's move right after a check. A partly right one only gets its amber border. */
const reactions: Record<Verdict, string> = { right: 'animate-pulse-good', partly: '', wrong: 'animate-shake' }

export function Runner({ test, loadedAt, adapter }: RunnerProps) {
  const t = useT()
  const showError = useErrorToast()
  const practice = test.mode === 'practice'
  const total = test.items.length

  const [drafts, setDrafts] = useState(() => test.items.map(draftFor))
  const [checks, setChecks] = useState(() => test.items.map((item) => item.check))
  // A refresh in Practice carries on at the first question that isn't checked.
  const [index, setIndex] = useState(() => {
    const open = test.items.findIndex((item) => !item.check)
    return open < 0 ? total - 1 : open
  })
  const [justChecked, setJustChecked] = useState<number | null>(null)
  /** Practice: how many questions in a row are fully right, as of the latest check. */
  const [inARow, setInARow] = useState(test.inARow)
  const [confirm, setConfirm] = useState<'leave' | 'finish' | null>(null)
  const [busy, setBusy] = useState<Work>(null)
  /** The same as busy, but up to date at once, so a double tap or the timer can't send twice. */
  const work = useRef<Work>(null)
  const [unsent, setUnsent] = useState(false)

  const [endsAt] = useState(() => (test.secondsLeft === null ? null : loadedAt + test.secondsLeft * 1000))
  const secondsLeft = useSecondsLeft(endsAt)
  const timeUp = secondsLeft === 0

  const item = test.items[index]
  const draft = drafts[index]
  const check = checks[index]
  const locked = check !== null || timeUp
  const last = index === total - 1
  const answered = test.items.map((each, i) => checks[i] !== null || toAnswer(each, drafts[i]) !== null)
  const unanswered = answered.filter((is) => !is).length
  const done = practice ? checks.filter(Boolean).length : total - unanswered

  const sheet = useRef<HTMLDivElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const shown = useRef(index)

  function claim(next: Work) {
    // Whatever is being sent, the reading is over.
    if (next) stopSpeaking()
    work.current = next
    setBusy(next)
  }

  function change(next: Draft) {
    if (locked || work.current) return
    setDrafts((all) => replaced(all, index, next))
    // The count in the question would be out of date.
    if (practice && confirm === 'finish') setConfirm(null)
  }

  function go(to: number) {
    if (to === index) return
    setIndex(to)
    setJustChecked(null)
    setConfirm((open) => (open === 'finish' ? null : open))
  }

  async function checkCurrent() {
    const answer = toAnswer(item, draft)
    if (!practice || locked || !answer || work.current) return
    const at = index
    claim('check')
    try {
      const result = await adapter.check(answer)
      if (!result) return
      setChecks((all) => replaced(all, at, result))
      setDrafts((all) => replaced(all, at, draftFor({ ...test.items[at], check: result })))
      setJustChecked(at)
      setInARow(result.inARow)
    } catch (error) {
      // The timer or Leave has taken over, and what it says counts.
      if (work.current !== 'check') return
      showError(error, ['answer', 'position'])
      if (error instanceof ApiError && error.code === 'time_up') {
        claim(null)
        void finish(true)
      }
    } finally {
      if (work.current === 'check') claim(null)
    }
  }

  async function finish(timedOut: boolean) {
    if (work.current === 'finish' || work.current === 'leave') return
    claim('finish')
    setConfirm(null)
    setUnsent(false)
    const answers = test.items.flatMap((each, i) => (checks[i] ? [] : (toAnswer(each, drafts[i]) ?? [])))
    try {
      await adapter.submit(answers, timedOut)
    } catch (error) {
      claim(null)
      setUnsent(true)
      showError(error)
    }
  }

  async function leave() {
    if (work.current === 'finish' || work.current === 'leave') return
    claim('leave')
    setConfirm(null)
    try {
      await adapter.leave()
    } catch (error) {
      claim(null)
      // The timer may have run out while this was being tried.
      setUnsent(endsAt !== null && Date.now() >= endsAt)
      showError(error)
    }
  }

  /** Practice goes straight to the results when nothing is left blank. Everything else asks first. */
  function askToFinish() {
    if (practice && unanswered === 0) void finish(false)
    else setConfirm('finish')
  }

  function forward() {
    if (last) askToFinish()
    else go(index + 1)
  }

  function enter() {
    if (timeUp || work.current) return
    if (practice && !check) void checkCurrent()
    else if (practice || answered[index]) forward()
  }

  const onTimeUp = useEffectEvent(() => void finish(true))
  useEffect(() => {
    if (timeUp) onTimeUp()
  }, [timeUp])

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
    const target = event.target instanceof HTMLElement ? event.target : document.body

    if (event.key === 'Enter') {
      // Buttons, links and menus answer Enter themselves, and so does an option that isn't picked yet.
      const ours =
        target === document.body ||
        target === sheet.current ||
        target.matches('[data-answer], [role="radio"][aria-checked="true"]')
      if (!ours || event.repeat) return
      event.preventDefault()
      enter()
      return
    }

    // Letters typed into a field are only letters.
    if (target.closest('input, textarea, select') || locked) return
    const picked = pickByKey(item, draft, event.key)
    if (picked) change(picked)
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  // The button or box that had the focus is often gone on the next question.
  useEffect(() => {
    if (shown.current === index) return
    shown.current = index
    if (!sheet.current?.contains(document.activeElement)) sheet.current?.focus()
  }, [index])

  const showingNewCheck = justChecked === index
  useEffect(() => {
    if (showingNewCheck) nextButton.current?.focus()
  }, [showingNewCheck])

  const states = test.items.map((_, i): SegmentState => {
    const graded = checks[i]
    if (practice) return graded ? verdictOf(graded) : 'open'
    return answered[i] ? 'answered' : 'open'
  })
  const verdict = check ? verdictOf(check) : null
  const hint = keyHint(item, practice, locked)

  const finishConfirm = (
    <InlineConfirm
      question={
        practice
          ? t('test.seeUnanswered', { n: unanswered })
          : unanswered > 0
            ? t('test.submitUnanswered', { n: unanswered })
            : t('test.submitConfirm')
      }
      confirmLabel={t(practice ? 'test.seeResults' : 'test.submit')}
      cancelLabel={t('common.cancel')}
      onConfirm={() => void finish(false)}
      onCancel={() => {
        setConfirm(null)
        sheet.current?.focus()
      }}
    />
  )

  return (
    <div className={cx(`hue-${test.hue}`, 'mx-auto grid w-full max-w-[780px] grid-cols-[minmax(0,1fr)] gap-4')}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Wraps within its own space, so the counter doesn't push Leave onto a line of its own. */}
        <div className="flex min-w-0 flex-[1_1_200px] flex-wrap items-center gap-2.5">
          <h1 className="on-highlight min-w-0 rounded-lg px-2.5 py-1 text-[0.9rem] wrap-anywhere phone:text-[0.9rem]">
            {test.bankName}
          </h1>
          <span className="text-[0.84rem] text-muted">
            {t(practice ? 'mode.practice' : 'mode.exam')}
            {test.delivery === 'voice' && ` · ${t('delivery.voice')}`}
          </span>
          {practice && inARow >= 2 && (
            // A new one each time the number grows, so it pops again.
            <span
              key={inARow}
              data-testid="in-a-row"
              className="inline-flex animate-pop items-center gap-1 rounded-full border-[1.5px] border-flame bg-[color-mix(in_srgb,var(--flame)_14%,var(--surface))] py-[3px] pr-3 pl-2 text-[0.85rem] font-extrabold"
            >
              <FlameIcon lit className="size-[18px]" />
              <span>
                <Figures text={t('test.inARow')} values={{ n: inARow }} />
              </span>
            </span>
          )}
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2.5">
          {secondsLeft !== null && (
            <span
              role="timer"
              aria-label={t('test.timeLeft')}
              data-low={secondsLeft < 60 || undefined}
              className={cx(
                'num rounded-full border-[1.5px] px-3 py-1 font-bold',
                secondsLeft < 60 ? 'animate-tick border-bad bg-bad-soft text-bad' : 'border-line bg-surface',
              )}
            >
              {clockText(secondsLeft)}
            </span>
          )}
          {confirm === 'leave' ? (
            <InlineConfirm
              question={t('test.leaveConfirm')}
              confirmLabel={t('test.leave')}
              cancelLabel={t('common.cancel')}
              onConfirm={() => void leave()}
              onCancel={() => {
                setConfirm(null)
                sheet.current?.focus()
              }}
            />
          ) : (
            <Button variant="ghost" size="sm" disabled={busy === 'finish' || busy === 'leave'} onClick={() => setConfirm('leave')}>
              {t('test.leave')}
            </Button>
          )}
        </div>
      </div>

      <Navigator states={states} current={index} onJump={go} />

      <div
        key={item.position}
        ref={sheet}
        tabIndex={-1}
        data-verdict={verdict ?? undefined}
        className={cx(
          'min-w-0 scroll-mt-24 rounded-sheet border-2 bg-surface p-7 shadow-[7px_7px_0_var(--hl)] outline-none phone:p-[18px] phone:shadow-[5px_5px_0_var(--hl)]',
          verdict ? borders[verdict] : 'border-ink',
          verdict && showingNewCheck ? reactions[verdict] : 'animate-q-in',
        )}
      >
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
          <span className="num text-[2rem] leading-none font-bold">{String(index + 1).padStart(2, '0')}</span>
          <span className="num text-[0.84rem] text-muted">/ {total}</span>
          <span className="on-highlight ml-auto rounded-full px-3 py-1 text-[0.75rem] font-bold">{typeTag(t, item)}</span>
        </p>
        <h2 className="mt-[18px] text-[1.3rem] leading-snug whitespace-pre-line wrap-anywhere phone:text-[1.1rem]">
          {item.prompt}
        </h2>
        {test.delivery === 'voice' && !locked && (
          <VoiceBar
            item={item}
            draft={draft}
            busy={busy !== null}
            onUse={(next) => {
              change(next)
              // The button pressed is gone, and from here Enter checks.
              sheet.current?.focus({ preventScroll: true })
            }}
          />
        )}
        <div className="mt-[18px]">
          <AnswerArea item={item} draft={draft} check={check} locked={locked} onChange={change} />
        </div>
        {/* Here before the feedback is, so a screen reader announces it. */}
        <div role="status">
          {check && (
            <div className="pt-[18px]">
              <Feedback item={item} check={check} />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        {timeUp ? (
          unsent ? (
            <>
              <p role="alert" className="min-w-0 flex-1 font-semibold">
                {t('test.timeUpFailed')}
              </p>
              <Button variant="primary" size="big" onClick={() => void finish(true)}>
                {t('common.tryAgain')}
              </Button>
            </>
          ) : (
            <p className="font-semibold">{t('errors.time_up')}</p>
          )
        ) : (
          <>
            <Button variant="ghost" disabled={index === 0} onClick={() => go(index - 1)}>
              {t('test.previous')}
            </Button>
            {hint && <span className="text-[0.8rem] text-muted phone:hidden">{t(hint)}</span>}
            {/* Stays on the right when it wraps to a line of its own. */}
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2.5">
              {!practice ? (
                <>
                  {!last && (
                    <Button variant="primary" size="big" onClick={() => go(index + 1)}>
                      {t('test.next')}
                    </Button>
                  )}
                  {confirm === 'finish' ? (
                    finishConfirm
                  ) : (
                    <Button
                      variant={last ? 'primary' : 'default'}
                      size={last ? 'big' : 'normal'}
                      disabled={busy !== null}
                      onClick={() => setConfirm('finish')}
                    >
                      {t('test.submitExam')}
                    </Button>
                  )}
                </>
              ) : check ? (
                confirm === 'finish' ? (
                  finishConfirm
                ) : (
                  <Button key="next" ref={nextButton} variant="primary" size="big" disabled={busy !== null} onClick={forward}>
                    {t(last ? 'test.seeResults' : 'test.nextQuestion')}
                  </Button>
                )
              ) : (
                <>
                  {/* On the last question there's nothing to skip to, so See results is here instead. */}
                  {!last ? (
                    <Button variant="ghost" onClick={() => go(index + 1)}>
                      {t('test.skip')}
                    </Button>
                  ) : confirm === 'finish' ? (
                    finishConfirm
                  ) : (
                    <Button variant="ghost" disabled={busy !== null} onClick={askToFinish}>
                      {t('test.seeResults')}
                    </Button>
                  )}
                  <Button
                    key="check"
                    variant="primary"
                    size="big"
                    disabled={!answered[index] || busy !== null}
                    onClick={() => void checkCurrent()}
                  >
                    {t('test.check')}
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </div>

      <p className="text-[0.84rem] text-muted">{t(practice ? 'test.checkedCount' : 'test.answeredCount', { a: done, b: total })}</p>
    </div>
  )
}

function typeTag(t: ReturnType<typeof useT>, item: TestItem) {
  switch (item.runAs) {
    case 'multipleChoice':
      return t('style.multipleChoice')
    case 'identification':
      return t('style.identification')
    case 'enumeration':
      return t('test.enumeration', { n: item.itemCount ?? 0 })
    default:
      return t('format.trueFalse')
  }
}

/** The shortcuts for this question, shown on desktop. */
function keyHint(item: TestItem, practice: boolean, locked: boolean): MessageKey | null {
  if (locked) return null
  if (item.runAs === 'multipleChoice') return practice ? 'test.keysChoiceCheck' : 'test.keysChoiceNext'
  if (item.runAs === 'trueFalse') return practice ? 'test.keysTrueFalseCheck' : 'test.keysTrueFalseNext'
  return null
}
