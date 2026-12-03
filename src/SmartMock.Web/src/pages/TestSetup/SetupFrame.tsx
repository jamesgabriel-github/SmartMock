/* The setup column: Back, then the band in the bank's hue over the settings. */
import type { ReactNode } from 'react'
import { Count } from '../../components/Count'
import { Crumb } from '../../components/Crumb'
import { cx } from '../../components/cx'
import { useT } from '../../i18n/languageContext'

type SetupFrameProps = {
  /** Where Back goes. */
  back: string
  hue: number
  /** The bank's name, or what stands in for it. */
  title: string
  /** The line under the name. */
  line?: ReactNode
  children: ReactNode
}

export function SetupFrame({ back, hue, title, line, children }: SetupFrameProps) {
  const t = useT()

  return (
    <div className="mx-auto grid w-full max-w-[680px] grid-cols-[minmax(0,1fr)] gap-[22px]">
      <Crumb to={back}>{t('setup.back')}</Crumb>
      <div
        className={cx(
          `hue-${hue}`,
          'on-highlight rounded-[20px] border-2 border-on-hl px-[22px] py-5 shadow-[6px_6px_0_var(--on-hl)] phone:p-[18px]',
        )}
      >
        <p className="text-[0.72rem] font-bold tracking-[0.1em] uppercase opacity-75">{t('setup.eyebrow')}</p>
        <h1 className="wrap-anywhere">{title}</h1>
        {line && <p className="mt-1.5 flex flex-wrap gap-x-2 opacity-80">{line}</p>}
      </div>
      {children}
    </div>
  )
}

/** "{n} ready questions", under the bank's name. */
export function ReadyCount({ n }: { n: number }) {
  const t = useT()
  return <Count n={n} text={t(n === 1 ? 'setup.readyCountOne' : 'setup.readyCount')} />
}
