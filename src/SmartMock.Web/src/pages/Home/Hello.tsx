/* The top of Home: today's date, a greeting, a line about the streak and the big Start a test button. */
import { useNavigate } from 'react-router'
import type { Progress } from '../../api/progress'
import { useMe } from '../../api/session'
import { cx } from '../../components/cx'
import { BanksIcon, PlayIcon } from '../../components/icons'
import { dayText, manilaHour } from '../../i18n/dates'
import { useLanguage, useT } from '../../i18n/languageContext'
import type { MessageKey } from '../../i18n/t'
import { useStartATest } from '../TestSetup/useStartATest'

/** The greeting for the time of day in Manila. It's Filipino in both app languages. */
function greetingKey(hour: number): MessageKey {
  if (hour < 12) return 'home.morning'
  return hour < 18 ? 'home.afternoon' : 'home.evening'
}

type HelloProps = {
  progress: Progress
  /** Some bank has Ready questions. */
  canTest: boolean
}

export function Hello({ progress, canTest }: HelloProps) {
  const { t, language } = useLanguage()
  const me = useMe().data
  const { days, studiedToday } = progress.streak

  return (
    <div className="flex flex-wrap items-end justify-between gap-x-7 gap-y-5 phone:gap-4">
      <div className="min-w-0 flex-[1_1_340px]">
        <p className="text-[0.72rem] font-bold tracking-[0.1em] text-muted uppercase">{dayText(language, progress.today)}</p>
        <h1 className="mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] phone:text-[1.6rem]">
          {t(greetingKey(manilaHour(new Date())), { name: me?.firstName ?? '' })}
        </h1>
        <p className="mt-1.5 text-muted">
          {studiedToday ? t('home.studied') : days > 0 ? t('home.keepStreak', { n: days + 1 }) : t('home.startStreak')}
        </p>
      </div>
      <StartButton canTest={canTest} nudge={canTest && !studiedToday} />
    </div>
  )
}

/** With nothing to test yet, it goes to the banks and says why. */
function StartButton({ canTest, nudge }: { canTest: boolean; nudge: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  const startTest = useStartATest()
  const Icon = canTest ? PlayIcon : BanksIcon

  return (
    <button
      type="button"
      onClick={() => void (canTest ? startTest() : navigate('/banks'))}
      className="flex max-w-full cursor-pointer items-center gap-4 rounded-[24px] bg-accent py-4 pr-7 pl-4 text-left text-on-accent shadow-cta transition-[translate,box-shadow] duration-150 ease-soft hover:-translate-y-0.5 hover:shadow-cta-hover active:translate-y-1 active:shadow-cta-press phone:w-full phone:py-3.5 phone:pr-[18px] phone:pl-3.5"
    >
      <span
        data-nudge={nudge || undefined}
        className={cx('grid size-14 flex-none place-items-center rounded-full bg-on-accent text-accent', nudge && 'animate-cta-pulse')}
      >
        <Icon className={cx('size-[26px]', canTest && 'translate-x-px')} />
      </span>
      <span className="grid min-w-0 gap-[3px]">
        <b className="font-display text-[1.3rem] leading-tight tracking-[-0.01em] phone:text-[1.15rem]">
          {t('common.startTest')}
        </b>{' '}
        <span className="text-[0.86rem] font-semibold opacity-90">{t(canTest ? 'home.startHelp' : 'home.startNone')}</span>
      </span>
    </button>
  )
}
