/* The stack of tilted index cards on the log in page. Decoration only. */
import { useEffect, useRef, useState } from 'react'
import { cx } from '../../components/cx'
import { REDUCED_MOTION, useMediaQuery } from '../../components/useMediaQuery'
import { useT } from '../../i18n/languageContext'

const options = ['Andres Bonifacio', 'Emilio Aguinaldo', 'José Rizal', 'Apolinario Mabini']
const rightAnswer = 1
// Which option is picked on each second of the loop: nothing, a wrong one, then the right one for a while.
const picks = [-1, 2, 1, 1, 1]

function useDemoPick() {
  const still = useMediaQuery(REDUCED_MOTION)
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (still) return
    const timer = setInterval(() => setStep((s) => (s + 1) % picks.length), 1000)
    return () => clearInterval(timer)
  }, [still])

  return still ? rightAnswer : picks[step]
}

const card = 'absolute top-0 right-[30px] bottom-5 left-0 rounded-[18px] border-2 px-[18px] py-4 shadow-float'
const tag = 'inline-block rounded-full border-[1.5px] border-on-hl bg-hl px-2.5 py-[3px] text-[0.72rem] font-extrabold text-on-hl'

export function CardStack({ className }: { className?: string }) {
  const pick = useDemoPick()
  const t = useT()

  return (
    <div aria-hidden="true" data-testid="card-stack" className={cx('relative h-[300px]', className)}>
      <div className={cx(card, 'hue-2 border-on-hl bg-hl [transform:rotate(-7deg)_translate(-8px,14px)]')}>
        <span className={tag}>{t('demo.biology')}</span>
      </div>
      <div className={cx(card, 'hue-3 border-on-hl bg-hl [transform:rotate(4deg)_translate(22px,6px)]')}>
        <span className={tag}>{t('demo.databases')}</span>
      </div>
      <div className={cx(card, 'grid animate-float content-start gap-2.5 border-ink bg-surface text-ink [transform:rotate(-1.5deg)]')}>
        <div className="flex items-center justify-between">
          <span className={cx(tag, 'hue-0')}>{t('demo.history')}</span>
          <span className="num text-[0.85rem] text-muted">3 / 10</span>
        </div>
        <div className="font-display text-base leading-[1.3] font-semibold tracking-[-0.01em]">
          {t('demo.question')}
        </div>
        <div className="grid gap-1.5">
          {options.map((option, index) => {
            const right = pick === index && index === rightAnswer
            const picked = pick === index && !right
            return (
              <div
                key={option}
                className={cx(
                  'flex items-center gap-2.5 rounded-[10px] border-[1.5px] px-2 py-[5px] text-[0.86rem] leading-[1.4] font-semibold transition-[background-color,border-color,scale] duration-300 ease-soft',
                  right ? 'scale-[1.02] border-good bg-good-soft' : picked ? 'border-accent bg-accent-soft' : 'border-line',
                )}
              >
                <span
                  className={cx(
                    'grid size-[22px] flex-none place-items-center rounded-full border-[1.5px] text-[0.7rem] font-extrabold',
                    right ? 'border-good bg-good text-on-accent' : 'border-line',
                  )}
                >
                  {'ABCD'[index]}
                </span>
                {option}
              </div>
            )
          })}
        </div>
        <div
          className={cx(
            'absolute right-4 bottom-3.5 font-display font-bold text-good transition-[opacity,translate,scale] duration-300 ease-soft',
            pick === rightAnswer ? 'opacity-100' : 'translate-y-2 scale-90 opacity-0',
          )}
        >
          {t('demo.cheer')}
        </div>
      </div>
    </div>
  )
}

/* The stack is drawn at 400 x 300; the extra room is for the tilted back cards. */
const FIT_WIDTH = 430
const FIT_HEIGHT = 320

/** On phones the stack takes whatever height is left, scaled down to fit, so the start page needs no scrolling. */
export function FittedCardStack() {
  const space = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const element = space.current!
    const fit = () => {
      const box = element.getBoundingClientRect()
      setScale(Math.min(1, box.height / FIT_HEIGHT, box.width / FIT_WIDTH))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={space} className="relative min-h-[130px] flex-[1_1_0]">
      <div className="absolute top-1/2 left-1/2 w-[400px] -translate-x-1/2 -translate-y-1/2" style={{ scale }}>
        <CardStack />
      </div>
    </div>
  )
}
