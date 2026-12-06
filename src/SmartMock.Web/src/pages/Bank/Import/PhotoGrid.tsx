/* The chosen photos, numbered in the order they'll be read, each of which can be turned, moved or removed. */
import { useCallback, useEffect, useRef, type ComponentProps } from 'react'
import { Button } from '../../../components/Button'
import { cx } from '../../../components/cx'
import { useT } from '../../../i18n/languageContext'
import { NumberBadge } from './NumberBadge'

export type Photo = {
  id: number
  file: File
  /** How far it's been turned, in degrees: 0, 90, 180 or 270. */
  turn: number
}

type PhotoGridProps = {
  photos: Photo[]
  /** They're being read, so they can't be changed. */
  locked: boolean
  max: number
  onChange: (photos: Photo[]) => void
  onAdd: () => void
}

export function PhotoGrid({ photos, locked, max, onChange, onAdd }: PhotoGridProps) {
  const t = useT()
  const list = useRef<HTMLOListElement>(null)
  /** The button to focus once a moved photo is in its new place: the one pressed, or its opposite at an end. */
  const moved = useRef<{ id: number; by: -1 | 1 } | null>(null)

  useEffect(() => {
    const move = moved.current
    if (!move) return
    moved.current = null
    const find = (by: number) =>
      list.current?.querySelector<HTMLButtonElement>(`[data-move="${move.id} ${by}"]:not(:disabled)`)
    ;(find(move.by) ?? find(-move.by))?.focus()
  }, [photos])

  function move(index: number, by: -1 | 1) {
    const next = [...photos]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    moved.current = { id: photos[index].id, by }
    onChange(next)
  }

  const turn = (id: number) =>
    onChange(photos.map((photo) => (photo.id === id ? { ...photo, turn: (photo.turn + 90) % 360 } : photo)))

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
      <ol ref={list} className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2.5">
        {photos.map((photo, index) => {
          const n = index + 1
          return (
            <li key={photo.id} className="flex min-w-0 flex-col gap-1.5 rounded-xl border-[1.5px] border-line p-2">
              <div className="relative grid aspect-[3/4] place-items-center overflow-hidden rounded-lg bg-sunk">
                <Picture photo={photo} label={t('upload.photo', { n })} />
                <NumberBadge n={n} />
              </div>
              {!locked && (
                // Rotate and the two arrows in a row, and Remove under them, so a narrow card stays tidy.
                <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-0.5">
                  <Small label={t('upload.rotateN', { n })} onClick={() => turn(photo.id)}>
                    {t('upload.rotate')}
                  </Small>
                  <Small label={t('upload.moveUp', { n })} data-move={`${photo.id} -1`} disabled={index === 0} onClick={() => move(index, -1)}>
                    ↑
                  </Small>
                  <Small
                    label={t('upload.moveDown', { n })}
                    data-move={`${photo.id} 1`}
                    disabled={index === photos.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </Small>
                  <Small label={t('upload.removeN', { n })} danger onClick={() => onChange(photos.filter((p) => p.id !== photo.id))}>
                    {t('upload.remove')}
                  </Small>
                </div>
              )}
            </li>
          )
        })}
        {!locked && photos.length < max && (
          <li className="grid min-h-[150px] place-items-center rounded-xl border-[1.5px] border-dashed border-line p-2">
            <Button variant="ghost" onClick={onAdd}>
              {t('upload.addMore')}
            </Button>
          </li>
        )}
      </ol>
      <p className="text-[0.84rem] text-muted">{t('upload.photoTips')}</p>
      <p className="text-[0.84rem] text-muted">{t('upload.betterSource')}</p>
    </div>
  )
}

type SmallProps = Omit<ComponentProps<'button'>, 'className'> & { label: string; danger?: boolean }

function Small({ label, danger, ...button }: SmallProps) {
  return (
    <Button
      variant={danger ? 'danger-text' : 'ghost'}
      size="sm"
      aria-label={label}
      // Remove has a row to itself.
      className={cx('min-w-7 px-1! phone:min-w-9', danger && 'col-span-3')}
      {...button}
    />
  )
}

function Picture({ photo, label }: { photo: Photo; label: string }) {
  // The photo's address lasts as long as the picture is on screen.
  const show = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image) return
      const url = URL.createObjectURL(photo.file)
      image.src = url
      return () => URL.revokeObjectURL(url)
    },
    [photo.file],
  )
  const sideways = photo.turn % 180 !== 0

  return (
    <img
      ref={show}
      alt={label}
      // Turned on its side, a tall picture has to fit across the narrow frame.
      className={`max-h-full max-w-full object-contain transition-[rotate,scale] duration-200 ease-soft ${sideways ? 'scale-75' : ''}`}
      style={{ rotate: `${photo.turn}deg` }}
    />
  )
}
