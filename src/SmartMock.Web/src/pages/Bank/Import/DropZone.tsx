/* The empty upload popup: one big button that opens the file picker, and files can be dropped on it. */
import { useId } from 'react'
import type { ImportLimits } from '../../../api/session'
import { cx } from '../../../components/cx'
import { UploadIcon } from '../../../components/icons'
import { useT } from '../../../i18n/languageContext'
import { MAX_UPLOAD_MB } from '../Generate/checkSource'

type DropZoneProps = { over: boolean; limits: ImportLimits; onChoose: () => void }

export function DropZone({ over, limits, onChoose }: DropZoneProps) {
  const t = useT()
  const labelId = useId()
  const hintId = useId()
  const sourceId = useId()

  return (
    <button
      type="button"
      onClick={onChoose}
      aria-labelledby={labelId}
      aria-describedby={`${hintId} ${sourceId}`}
      className={cx(
        'flex min-h-[220px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-5 text-center transition-colors duration-150 hover:border-accent hover:bg-accent-soft phone:min-h-[180px]',
        over ? 'border-accent bg-accent-soft' : 'border-line bg-sunk',
      )}
    >
      <span className="mb-1 grid size-13 place-items-center rounded-full bg-surface text-accent">
        <UploadIcon className="size-[26px]" />
      </span>
      <b>{t(over ? 'upload.dropToAdd' : 'upload.drag')}</b>
      <span className="text-[0.84rem] text-muted">{t('upload.or')}</span>
      <span id={labelId} className="rounded-full border-[1.5px] border-line bg-surface px-3 py-[5px] text-[0.8rem] font-bold">
        {t('upload.choose')}
      </span>
      <span id={hintId} className="mt-1 max-w-[380px] text-[0.84rem] text-muted">
        {t('upload.hint', { n: MAX_UPLOAD_MB, photos: limits.maxPhotos })}
      </span>
      <span id={sourceId} className="max-w-[380px] text-[0.84rem] text-muted">
        {t('upload.betterSource')}
      </span>
    </button>
  )
}
