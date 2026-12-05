/* The files of Import a test, checked before any of them is read (docs/05 section 5.6a): one document, or
   up to a few photos. */
import type { ImportLimits } from '../../../api/session'
import { MAX_UPLOAD_MB, typeList, UPLOAD_TYPES, type Problem } from '../Generate/checkSource'
import { extensionOf } from './readDocument'

export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const PHOTO_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp']

/** What the file picker offers, so a phone shows the camera, the gallery and files. */
export const ACCEPT = [...UPLOAD_TYPES, ...PHOTO_TYPES].join(',')

/** Whether what's being dragged is files, not text. */
export const hasFiles = (event: { dataTransfer: DataTransfer | null }) =>
  Array.from(event.dataTransfer?.types ?? []).includes('Files')

export const isDocument = (file: File) => UPLOAD_TYPES.includes(extensionOf(file.name))

export const isPhoto = (file: File) =>
  !isDocument(file) && (PHOTO_TYPES.includes(file.type) || PHOTO_EXTENSIONS.includes(extensionOf(file.name)))

// Rounded up, so a file just over the limit doesn't read as being exactly on it.
const shownSize = (bytes: number) => (Math.ceil((bytes / (1024 * 1024)) * 10) / 10).toFixed(1)

/** What's wrong with files being added, `held` being the photos already there. */
export function filesProblem(files: File[], held: number, limits: ImportLimits): Problem | null {
  const other = files.find((file) => !isDocument(file) && !isPhoto(file))
  if (other) return { words: (t) => t('upload.wrongType', { types: typeList, name: other.name }) }

  const documents = files.filter(isDocument)
  if (documents.length > 0) {
    if (documents.length < files.length) return { words: (t) => t('upload.mixed') }
    if (documents.length > 1) return { words: (t) => t('upload.oneAtATime') }
    const [file] = documents
    if (file.size <= MAX_UPLOAD_MB * 1024 * 1024) return null
    return { words: (t) => t('upload.tooBig', { name: file.name, size: shownSize(file.size), max: MAX_UPLOAD_MB }) }
  }

  const big = files.find((file) => file.size > limits.maxPhotoMb * 1024 * 1024)
  if (big) {
    return {
      words: (t) => t('upload.photoTooBig', { name: big.name, size: shownSize(big.size), max: limits.maxPhotoMb }),
    }
  }
  if (held + files.length > limits.maxPhotos) return { words: (t) => t('upload.tooMany', { n: limits.maxPhotos }) }
  return null
}
