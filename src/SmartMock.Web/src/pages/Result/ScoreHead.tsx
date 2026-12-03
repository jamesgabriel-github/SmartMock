/* The band at the top of a result: the score counting up, the verdict and what to do next. */
import { useNavigate } from 'react-router'
import type { ResultVerdict, TestResult } from '../../api/attempts'
import { Button } from '../../components/Button'
import { cx } from '../../components/cx'
import { Figures } from '../../components/Figures'
import { FlameIcon } from '../../components/icons'
import { Ring } from '../../components/Ring'
import { agoText } from '../../i18n/dates'
import { useLanguage } from '../../i18n/languageContext'
import type { MessageKey } from '../../i18n/t'
import { clockText } from '../TakeTest/useSecondsLeft'
import { scoreText } from './numbers'
import { useCountUp } from './useCountUp'

const verdicts: Record<ResultVerdict, MessageKey> = {
  excellent: 'result.excellent',
  passed: 'result.passed',
  almost: 'result.almost',
  keepReviewing: 'result.keepReviewing',
}

const chip = 'inline-flex items-center rounded-full border-[1.5px] px-[11px] py-1 text-[0.82rem] font-semibold'

const quietChip = cx(chip, 'border-on-hl/22 bg-on-hl/8')

export function ScoreHead({ result }: { result: TestResult }) {
  const { t, language } = useLanguage()
  const navigate = useNavigate()
  const shown = useCountUp(result.percent)
  const { bankId } = result

  return (
    <div className="on-highlight flex flex-wrap items-center gap-7 rounded-[24px] border-2 border-on-hl p-[26px] shadow-[7px_7px_0_var(--on-hl)] phone:gap-4 phone:p-[18px]">
      <div className="flex-none animate-pop-ring">
        <Ring value={shown} label={t('ring.score', { n: result.percent })} size={148} stroke={14} still>
          <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="currentColor" className="num text-[30px] font-bold">
            {shown}%
          </text>
        </Ring>
      </div>
      {/* Drops under the ring where there isn't room beside it. */}
      <div className="grid min-w-0 flex-[1_1_260px] gap-2.5">
        <p className="text-[0.72rem] font-bold tracking-[0.1em] uppercase opacity-75">
          {t(result.mode === 'exam' ? 'result.examResults' : 'result.practiceResults')} ·{' '}
          {agoText(t, new Date(result.finishedAt))}
        </p>
        <h1 className="text-[clamp(1.7rem,7vw,3rem)] leading-none phone:text-[clamp(1.5rem,7vw,2.4rem)]">
          {t(verdicts[result.verdict])}
        </h1>
        <p className="font-medium">
          <Figures
            text={t('result.line')}
            values={{ score: scoreText(result.score, language, 2), n: result.questionCount, mark: result.passMark }}
          />
          {result.timedOut && ` · ${t('result.timeRanOut')}`}
        </p>
        <ul className="flex flex-wrap gap-1.5">
          {result.isNewBest && (
            <li className={cx(chip, 'animate-pop-late border-on-hl bg-on-hl text-on-ink')}>{t('result.newBest')}</li>
          )}
          <li className={quietChip}>
            <span>
              <Figures text={t('result.fullyCorrect')} values={{ n: result.fullyCorrect }} />
            </span>
          </li>
          <li className={quietChip}>
            <span>
              <Figures text={t('result.taken')} values={{ time: clockText(result.durationSeconds) }} />
            </span>
          </li>
          {result.bestRun !== null && result.bestRun >= 2 && (
            <li className={cx(quietChip, 'gap-[5px]')}>
              <FlameIcon lit className="size-[15px]" />
              <span>
                <Figures text={t('result.bestRun')} values={{ n: result.bestRun }} />
              </span>
            </li>
          )}
        </ul>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {result.bankExists && bankId !== null ? (
            <>
              <Button variant="ink" size="big" onClick={() => void navigate(`/test/new?bankId=${bankId}`)}>
                {t('result.again')}
              </Button>
              <Button variant="ghost-ink" onClick={() => void navigate(`/banks/${bankId}`)}>
                {t('result.backToBank')}
              </Button>
            </>
          ) : (
            // With the bank gone there's nothing to take again (Gab, 2026-12-03).
            <Button variant="ink" size="big" onClick={() => void navigate('/results')}>
              {t('nav.results')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
