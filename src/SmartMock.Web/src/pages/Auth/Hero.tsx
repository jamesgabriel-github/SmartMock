import { cx } from '../../components/cx'

export function HeroTitle({ className }: { className?: string }) {
  return (
    <h1 className={cx('leading-[1.08] tracking-[-0.035em]', className)}>
      Turn your notes into a <mark className="highlight hue-0">mock exam</mark>.
    </h1>
  )
}

export function Lede({ className }: { className?: string }) {
  return (
    <p className={cx('max-w-[44ch] text-muted', className)}>
      Write questions or let SmartMock draft them from your notes, a web page or a file. Then test yourself by typing or
      by voice, and see exactly what to review.
    </p>
  )
}
