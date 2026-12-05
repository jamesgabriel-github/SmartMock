/* Photos or pages being read, in the upload popup: what's happening, how far it's got, and Cancel. */
import { Button } from '../../../components/Button'
import { useT } from '../../../i18n/languageContext'
import type { Stage } from './reading/readPages'

type ReadingProgressProps = { stage: Stage; of: 'photo' | 'page'; onCancel: () => void }

export function ReadingProgress({ stage, of, onCancel }: ReadingProgressProps) {
  const t = useT()
  const words = !stage.ready
    ? t('upload.gettingReady')
    : t(of === 'photo' ? 'upload.readingPhoto' : 'upload.readingPage', { n: stage.page, total: stage.total })
  // A sliver while the reader is made ready, so the bar doesn't look dead.
  const percent = stage.ready ? Math.round(stage.done * 100) : 4

  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-[0.84rem]">
          {words}
        </p>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
      <div
        role="progressbar"
        aria-label={words}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 overflow-hidden rounded-full bg-sunk"
      >
        <div className="h-full rounded-full bg-accent transition-[width] duration-500 ease-soft" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
