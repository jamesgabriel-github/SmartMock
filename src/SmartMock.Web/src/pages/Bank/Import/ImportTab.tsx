/* The Import a test tab (docs/05 section 5.6a): one text box, typed or pasted into, or filled from a file or
   photos. The user checks the text, then the questions are found from it. Leaving the tab forgets what wasn't saved. */
import { useEffect, useId, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { ApiError } from '../../../api/client'
import { errorCode, errorText } from '../../../api/errorText'
import { useImport, type Imported } from '../../../api/imports'
import { useMe } from '../../../api/session'
import { Button } from '../../../components/Button'
import { cx } from '../../../components/cx'
import { Filled } from '../../../components/Filled'
import { UploadIcon } from '../../../components/icons'
import { REDUCED_MOTION } from '../../../components/useMediaQuery'
import { useLanguage } from '../../../i18n/languageContext'
import { htmlLang, type Translate } from '../../../i18n/t'
import { MAX_TEXT_CHARS, textProblem } from '../Generate/checkSource'
import { hasFiles } from './files'
import { ImportResultList } from './ImportResultList'
import { UploadDialog, type Added } from './UploadDialog'

/** Where the box's text came from: a file, photos or a scanned PDF, and null when typed or pasted. */
type Origin = { from: 'file'; name: string } | { from: 'photos'; count: number } | { from: 'scan'; name: string } | null

type Found = Imported & {
  /** The box as it was when the questions were found. */
  text: string
  origin: Origin
}

/* A line that starts like a marked choice, "*b." or "* (b)". A file's bold choices arrive so. */
const MARKED_CHOICE = /^[ \t]*\*[ \t]*\(?[a-h][.)]/im

/** What the box was filled from, as the note, the result and the saved source name it. */
function originLabel(t: Translate, origin: Origin) {
  if (!origin) return t('import.typed')
  if (origin.from === 'file') return origin.name
  if (origin.from === 'scan') return t('import.scanned', { name: origin.name })
  return t(origin.count === 1 ? 'import.photosOne' : 'import.photos', { n: origin.count })
}

/** The sentences of the note above a filled box. */
function noteText(t: Translate, added: Added) {
  const sentences =
    added.from === 'file'
      ? [
          t('import.copied', { name: added.name }),
          MARKED_CHOICE.test(added.text) && t('import.marked'),
          t('import.check'),
          added.truncated && t('import.cut'),
        ]
      : [
          t('import.readFrom', { what: originLabel(t, added) }),
          t('import.misread'),
          added.from === 'scan' && added.pagesRead !== null && t('import.firstPages', { n: added.pagesRead }),
          added.truncated && t('import.cutPhotos'),
        ]
  return sentences.filter(Boolean).join(' ')
}

const scrollBehavior = (): ScrollBehavior => (window.matchMedia(REDUCED_MOTION).matches ? 'auto' : 'smooth')

export function ImportTab({ bankId, onSaved }: { bankId: number; onSaved: () => void }) {
  const { t, language } = useLanguage()
  const find = useImport(bankId)
  const [text, setText] = useState('')
  const [origin, setOrigin] = useState<Origin>(null)
  /** What the box was last filled with, for the note above it. */
  const [note, setNote] = useState<Added | null>(null)
  /** What was in the box before it was filled, which can be brought back once. */
  const [before, setBefore] = useState<{ text: string; origin: Origin } | null>(null)
  const limits = useMe().data?.importLimits
  /** The upload popup, open with the files dropped on the box, if any. */
  const [upload, setUpload] = useState<File[] | null>(null)
  const [over, setOver] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [found, setFound] = useState<Found | null>(null)
  /** Counts the times the box was filled, to move there each time. */
  const [filled, setFilled] = useState(0)

  const box = useRef<HTMLTextAreaElement>(null)
  const uploadButton = useRef<HTMLButtonElement>(null)
  const result = useRef<HTMLDivElement>(null)
  const boxId = useId()
  const helpId = useId()

  const busy = find.isPending
  const stale = found !== null && found.text !== text
  const number = (n: number) => new Intl.NumberFormat(`${htmlLang[language]}-PH`).format(n)

  /** Puts the cursor at the top of the box and brings it into view. */
  function toBox() {
    const area = box.current
    if (!area) return
    area.focus({ preventScroll: true })
    area.setSelectionRange(0, 0)
    area.scrollTop = 0
    area.scrollIntoView?.({ behavior: scrollBehavior(), block: 'center' })
  }

  // After the popup has closed and handed the focus back.
  useEffect(() => {
    if (filled > 0) toBox()
  }, [filled])

  useEffect(() => {
    if (found) result.current?.scrollIntoView?.({ behavior: scrollBehavior(), block: 'start' })
  }, [found])

  function fill(added: Added) {
    setBefore(text.trim() && text !== added.text ? { text, origin } : null)
    setText(added.text)
    setOrigin(added)
    setNote(added)
    setProblem(null)
    setUpload(null)
    setFilled((times) => times + 1)
  }

  function undo() {
    if (!before) return
    setText(before.text)
    setOrigin(before.origin)
    setNote(null)
    setBefore(null)
    box.current?.focus()
  }

  function type(typed: string) {
    setText(typed)
    // An emptied box starts over. Otherwise it keeps its source, as the text is still mostly from there.
    if (typed.trim()) return
    setOrigin(null)
    setNote(null)
    setBefore(null)
  }

  async function findQuestions(event: FormEvent) {
    event.preventDefault()
    if (busy) return

    setProblem(null)
    if (textProblem(text)) {
      setProblem('text_too_short')
      return
    }

    try {
      const imported = await find.mutateAsync(
        origin === null
          ? { text, from: 'typed' }
          : { text, from: origin.from === 'file' ? 'file' : 'photos', label: originLabel(t, origin) },
      )
      setFound({ ...imported, text, origin })
    } catch (error) {
      // A 401 goes to log in, which says enough.
      if (error instanceof ApiError && error.status === 401) return
      const code = errorCode(error, ['text']) ?? 'server_error'
      // What was found before isn't what's in the box any more.
      if (code === 'no_questions_found') setFound(null)
      setProblem(code)
    }
  }

  const drag = {
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      // Also while working, so the browser doesn't open the file in place of the app.
      event.preventDefault()
      setOver(!busy)
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      setOver(false)
      if (!busy) setUpload(Array.from(event.dataTransfer.files))
    },
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-[18px]">
      <form
        onSubmit={(event) => void findQuestions(event)}
        aria-label={t('bank.import')}
        noValidate
        className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-card border border-line bg-surface p-[18px]"
      >
        <p className="text-[0.95rem] text-muted">{t('import.intro')}</p>

        {note && (
          <div
            role="status"
            className={cx(
              'flex flex-wrap items-baseline gap-x-3 gap-y-1.5 rounded-input px-3.5 py-2.5 text-[0.88rem] wrap-anywhere',
              // Photos can be misread, so that note is a warning.
              note.from === 'file' ? 'bg-accent-soft' : 'bg-warn-soft font-medium text-warn',
            )}
          >
            <span>{noteText(t, note)}</span>
            {before && (
              <button type="button" onClick={undo} className="cursor-pointer font-bold text-accent underline phone:min-h-11">
                {t('import.undo')}
              </button>
            )}
          </div>
        )}

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={boxId} className="text-[0.9rem] font-bold">
              {t('import.boxLabel')}
            </label>
            <Button
              ref={uploadButton}
              size="sm"
              disabled={busy}
              aria-haspopup="dialog"
              onClick={() => setUpload([])}
            >
              <UploadIcon />
              {t('import.upload')}
            </Button>
          </div>
          <div className="relative min-w-0" {...drag}>
            <textarea
              id={boxId}
              ref={box}
              rows={12}
              maxLength={MAX_TEXT_CHARS}
              value={text}
              disabled={busy}
              spellCheck={false}
              aria-describedby={helpId}
              placeholder={t('import.placeholder')}
              onChange={(event) => type(event.target.value)}
              className={cx(
                'block font-mono text-[0.84rem] leading-normal',
                over && 'border-accent! shadow-[0_0_0_3px_var(--accent-soft)]',
              )}
            />
            {over && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-accent bg-accent-soft/85 font-extrabold text-accent"
              >
                <UploadIcon className="size-[22px]" />
                {t('import.drop')}
              </div>
            )}
          </div>
          {text.length >= MAX_TEXT_CHARS && (
            <p role="status" className="text-[0.84rem] font-semibold text-warn">
              {t('import.full', { n: number(MAX_TEXT_CHARS) })}
            </p>
          )}
          <p id={helpId} className="text-[0.84rem] text-muted">
            <b>{t('import.helpTitle')}</b>{' '}
            <Filled
              text={t('import.help')}
              parts={{
                star: <Code>*</Code>,
                choice: <Code>*b.</Code>,
                truth: <Code>{t('import.exampleTruth')}</Code>,
                word: <Code>{t('import.exampleWord')}</Code>,
              }}
            />
          </p>
        </div>

        <p className="text-[0.84rem] text-muted">{t('import.allowed')}</p>

        {problem && (
          <p role="alert" className="text-[0.88rem] font-semibold text-bad wrap-anywhere">
            {problem === 'text_too_short' ? t('import.tooShort') : errorText(t, problem)}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" size="big" disabled={busy}>
            {t(busy ? 'gen.working' : stale ? 'import.findAgain' : 'import.find')}
          </Button>
          {/* Always there, so a screen reader hears it. */}
          <p role="status" className="min-w-0 text-[0.84rem] text-muted">
            {busy ? t('import.finding') : ''}
          </p>
        </div>
      </form>

      {upload && limits && (
        <UploadDialog
          dropped={upload}
          limits={limits}
          onAdd={fill}
          onClose={() => setUpload(null)}
          returnFocusTo={uploadButton}
        />
      )}

      {found && (
        <div ref={result} className="min-w-0 scroll-mt-20">
          <ImportResultList
            key={found.sourceId}
            bankId={bankId}
            sourceId={found.sourceId}
            result={found.result}
            label={originLabel(t, found.origin)}
            stale={stale}
            onSaved={onSaved}
            onFix={toBox}
          />
        </div>
      )}
    </div>
  )
}

function Code({ children }: { children: string }) {
  return <code className="rounded-[5px] bg-sunk px-[5px] font-mono text-[0.82rem] text-ink">{children}</code>
}
