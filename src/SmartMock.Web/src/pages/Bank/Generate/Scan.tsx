/* The sentence scan: a short replay of a finished result (docs/05 section 5.6). It reads each sentence in
   turn, highlights the ones that became questions and fades the ones that were skipped. */
import { useEffect, useRef, useState } from 'react'
import { cx } from '../../../components/cx'
import { REDUCED_MOTION, useMediaQuery } from '../../../components/useMediaQuery'
import { useT } from '../../../i18n/languageContext'

const PER_SENTENCE_MS = 260
const MAX_REPLAY_MS = 4000
/* A timer can't usefully tick faster than this, so a long text moves several sentences at a time. */
const MIN_TICK_MS = 50
/** Past this many, only the counter shows. */
export const MAX_SCAN_SENTENCES = 200

type ScanProps = {
  sentences: string[]
  /** The positions of the sentences that became questions, and of those that were skipped. */
  used: Set<number>
  skipped: Set<number>
  done: boolean
  onDone: () => void
}

export function Scan({ sentences, used, skipped, done, onDone }: ScanProps) {
  const t = useT()
  const still = useMediaQuery(REDUCED_MOTION)
  const total = sentences.length
  const [reached, setReached] = useState(0)
  const section = useRef<HTMLElement>(null)
  const read = done || still ? total : reached

  useEffect(() => {
    section.current?.scrollIntoView?.({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    // Only when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (done) return
    if (still || total === 0) {
      onDone()
      return
    }

    const length = Math.min(total * PER_SENTENCE_MS, MAX_REPLAY_MS)
    const tick = Math.max(length / total, MIN_TICK_MS)
    const step = Math.ceil((total * tick) / length)
    let at = 0
    const timer = window.setInterval(() => {
      at = Math.min(at + step, total)
      setReached(at)
      if (at === total) {
        window.clearInterval(timer)
        onDone()
      }
    }, tick)
    return () => window.clearInterval(timer)
  }, [done, still, total, onDone])

  const count = (set: Set<number>) => [...set].filter((index) => index < read).length
  const questions = count(used)

  return (
    <section
      ref={section}
      className="grid min-w-0 scroll-mt-20 gap-3 rounded-[18px] border-2 border-ink bg-surface px-5 py-[18px] shadow-[5px_5px_0_var(--ink)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2.5">
        <h2 className="text-[0.95rem] tracking-normal">{t(done ? 'gen.scanDone' : 'gen.scanReading')}</h2>
        {/* Busy while it counts, so a screen reader hears where it ends up. */}
        <p role="status" aria-busy={!done} className="text-[0.9rem] font-semibold">
          <span>{t(questions === 1 ? 'gen.becameOne' : 'gen.became', { n: questions })}</span>
          <span aria-hidden="true"> · </span>
          <span>{t('gen.skippedCount', { n: count(skipped) })}</span>
        </p>
      </div>
      {total <= MAX_SCAN_SENTENCES && (
        <>
          <p className="max-w-[75ch] text-[1.02rem] leading-[1.9] wrap-anywhere">
            {sentences.map((sentence, index) => (
              <span key={index}>
                <span
                  className={cx(
                    'scan-sentence',
                    index < read && used.has(index) && 'is-question',
                    index < read && !used.has(index) && 'is-skipped',
                    index === read && !done && 'is-now',
                  )}
                >
                  {sentence}
                </span>{' '}
              </span>
            ))}
          </p>
          <div className="flex flex-wrap gap-x-[18px] gap-y-1 text-[0.8rem] text-muted">
            <Legend text={t('gen.legendBecame')} mark={<mark className="highlight hue-0">{t('gen.legendHighlighted')}</mark>} />
            <Legend text={t('gen.legendSkipped')} mark={<span className="line-through opacity-60">{t('gen.legendFaded')}</span>} />
          </div>
        </>
      )}
    </section>
  )
}

/** A sentence with {mark} in it, and the sample of the style in its place. */
function Legend({ text, mark }: { text: string; mark: React.ReactNode }) {
  const [before, after] = text.split('{mark}')
  return (
    <span>
      {before}
      {mark}
      {after}
    </span>
  )
}
