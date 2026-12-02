/* What the page checks before sending anything (docs/05 section 5.6). The server checks it all again. */
import type { Translate } from '../../../i18n/t'

/* These match appsettings.json, which is what the server enforces. They're only for the words on screen and
   for saying no sooner. */
export const UPLOAD_TYPES = ['.txt', '.md', '.pdf', '.docx']
export const MAX_UPLOAD_MB = 10
export const MAX_PAGE_MB = 5
export const MAX_TEXT_CHARS = 100_000
const MIN_WORDS = 10

export const typeList = UPLOAD_TYPES.join(', ')

/** A problem as an error code, or as words made here when they name the file's own type or size. */
export type Problem = { code: string } | { words: (t: Translate) => string }

export function textProblem(text: string): Problem | null {
  return text.split(/\s+/).filter(Boolean).length < MIN_WORDS ? { code: 'text_too_short' } : null
}

export function urlProblem(typed: string): Problem | null {
  let url: URL
  try {
    url = new URL(typed.trim())
  } catch {
    return { code: 'url_invalid' }
  }
  return url.protocol === 'http:' || url.protocol === 'https:' ? null : { code: 'url_scheme' }
}

export function fileProblem(file: File | null): Problem | null {
  if (!file) return { code: 'file_missing' }

  const extension = /\.[^.]*$/.exec(file.name)?.[0].toLowerCase()
  if (!extension) return { words: (t) => t('gen.noExtension', { types: typeList }) }
  if (!UPLOAD_TYPES.includes(extension)) {
    return { words: (t) => t('gen.wrongType', { types: typeList, ext: extension }) }
  }

  const size = file.size / (1024 * 1024)
  if (size <= MAX_UPLOAD_MB) return null

  // Rounded up, so a file just over the limit doesn't read as being exactly on it.
  const shown = (Math.ceil(size * 10) / 10).toFixed(1)
  return { words: (t) => t('gen.fileTooBig', { n: shown, max: MAX_UPLOAD_MB }) }
}
