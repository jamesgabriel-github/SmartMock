import { cx } from '../../components/cx'
import { useT } from '../../i18n/languageContext'

export function HeroTitle({ className }: { className?: string }) {
  const t = useT()
  // The highlighted words go where {mark} is.
  const [before, after] = t('hero.title').split('{mark}')

  return (
    <h1 className={cx('leading-[1.08] tracking-[-0.035em]', className)}>
      {before}
      <mark className="highlight hue-0">{t('hero.mark')}</mark>
      {after}
    </h1>
  )
}

export function Lede({ className }: { className?: string }) {
  const t = useT()
  return <p className={cx('max-w-[44ch] text-muted', className)}>{t('hero.lede')}</p>
}
