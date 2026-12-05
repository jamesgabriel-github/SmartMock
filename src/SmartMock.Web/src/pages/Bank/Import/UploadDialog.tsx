/* The upload popup of Import a test (docs/05 section 5.6a): drop or choose one document or a few photos, see
   them, and add their text to the box. A .txt or .md is read here, and a .docx or PDF by the server, which
   keeps nothing. Photos and scanned PDFs are read here in the browser and never uploaded. Mounted only while
   open. */
import { useEffect, useId, useRef, useState, type DragEvent, type RefObject } from 'react'
import { ApiError } from '../../../api/client'
import { errorCode, errorText } from '../../../api/errorText'
import { useFileText } from '../../../api/imports'
import type { ImportLimits } from '../../../api/session'
import { Button } from '../../../components/Button'
import { cx } from '../../../components/cx'
import { CrossIcon, LockIcon } from '../../../components/icons'
import { useModalDialog } from '../../../components/useModalDialog'
import { useT } from '../../../i18n/languageContext'
import type { Problem } from '../Generate/checkSource'
import { DropZone } from './DropZone'
import { FilePreview, type Doc } from './FilePreview'
import { ACCEPT, filesProblem, hasFiles, isPhoto } from './files'
import { PhotoGrid, type Photo } from './PhotoGrid'
import { extensionOf, isPlainFile, readPlainFile, type BoxText } from './readDocument'
import { LONG_EDGE, photoCanvas } from './reading/images'
import { openPdf, type Pdf } from './reading/pdf'
import { ReadFailure, readPages, type Stage } from './reading/readPages'
import { ReadingProgress } from './ReadingProgress'

/** What goes in the box, and where it came from. */
export type Added = BoxText &
  (
    | { from: 'file'; name: string }
    | { from: 'photos'; count: number }
    /** `pagesRead` only when the PDF has more pages than were read. */
    | { from: 'scan'; name: string; pagesRead: number | null }
  )

type UploadDialogProps = {
  /** Files dropped on the box, which the popup opens with. */
  dropped: File[]
  limits: ImportLimits
  onAdd: (added: Added) => void
  onClose: () => void
  returnFocusTo: RefObject<HTMLElement | null>
}

/** Why a file couldn't be read. A PDF with no text in it is most often a scan. */
function readProblem(code: string | null, name: string): Problem {
  if (code !== 'no_text_found') return { code: code ?? 'server_error' }
  const scan = extensionOf(name) === '.pdf'
  return { words: (t) => t(scan ? 'upload.scan' : 'upload.noText') }
}

/** Why nothing came of reading photos or a scan. */
function readingProblem(error: unknown, photos: Photo[]): Problem {
  const failure = error instanceof ReadFailure ? error : null
  if (failure?.why === 'noWords') return { words: (t) => t('upload.noWords') }
  if (failure?.why !== 'page') return { words: (t) => t('upload.noReader') }
  const photo = photos[failure.index]
  if (!photo) return { code: 'file_unreadable' }
  return { words: (t) => t('upload.badPhoto', { name: photo.file.name }) }
}

export function UploadDialog({ dropped, limits, onAdd, onClose, returnFocusTo }: UploadDialogProps) {
  const t = useT()
  const fileText = useFileText()
  const [doc, setDoc] = useState<Doc | null>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [problem, setProblem] = useState<Problem | null>(null)
  const [over, setOver] = useState(false)
  /** Set while photos or pages are being read. */
  const [stage, setStage] = useState<Stage | null>(null)
  const reading = stage !== null
  const { dialogProps, title } = useModalDialog(onClose, returnFocusTo, reading)
  /** Counts the files taken, so an answer about one that's been changed or removed is let go. */
  const latest = useRef(0)
  const alive = useRef(true)
  const opened = useRef<Pdf | null>(null)
  const stop = useRef<AbortController | null>(null)
  const photoIds = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()

  // Leaving the page stops the reader and lets the PDF go.
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      stop.current?.abort()
      opened.current?.close()
      opened.current = null
    }
  }, [])

  /** Forgets the document that's there, if any. */
  function dropDocument() {
    latest.current++
    opened.current?.close()
    opened.current = null
    setDoc(null)
  }

  async function read(file: File) {
    dropDocument()
    setPhotos([])
    const turn = latest.current
    const stale = () => turn !== latest.current || !alive.current
    setDoc({ file, read: 'reading' })

    // A PDF is looked at here first: a scan is never uploaded.
    let pdf: Pdf | undefined
    if (extensionOf(file.name) === '.pdf') {
      try {
        pdf = await openPdf(file)
        if (stale()) return pdf.close()
        opened.current = pdf
        setDoc({ file, read: 'reading', pdf })
        const text = await pdf.hasText()
        if (stale()) return
        if (!text) return setDoc({ file, read: 'scan', pdf })
      } catch {
        // pdf.js couldn't manage it. The server still reads it, or says what's wrong with it.
        if (stale()) return
      }
    }

    let outcome: BoxText | { code: string | null }
    if (isPlainFile(file.name)) {
      outcome = await readPlainFile(file)
    } else {
      try {
        outcome = await fileText.mutateAsync(file)
      } catch (error) {
        outcome = { code: error instanceof ApiError ? errorCode(error, ['file']) : null }
      }
    }
    if (stale()) return

    if ('code' in outcome) {
      // A scan that slipped through: its pages can still be read here.
      if (pdf && outcome.code === 'no_text_found') return setDoc({ file, read: 'scan', pdf })
      setDoc({ file, read: 'failed', pdf })
      setProblem(readProblem(outcome.code, file.name))
    } else {
      setDoc({ file, read: { text: outcome.text, truncated: outcome.truncated }, pdf })
    }
  }

  function take(files: File[]) {
    if (files.length === 0 || reading) return
    // Files that can't be added leave what's there.
    const wrong = filesProblem(files, photos.length, limits)
    setProblem(wrong)
    if (wrong) return

    if (!isPhoto(files[0])) return void read(files[0])
    dropDocument()
    setPhotos([...photos, ...files.map((file) => ({ id: ++photoIds.current, file, turn: 0 }))])
  }

  function change(next: Photo[]) {
    setPhotos(next)
    setProblem(null)
  }

  function remove() {
    dropDocument()
    setProblem(null)
  }

  const scan = doc?.read === 'scan' && doc.pdf ? { name: doc.file.name, pdf: doc.pdf } : null
  const scanPages = scan ? Math.min(scan.pdf.pages, limits.maxOcrPages) : 0
  const ready = doc && typeof doc.read === 'object' ? { name: doc.file.name, text: doc.read } : null

  async function readHere() {
    const controller = new AbortController()
    stop.current = controller
    setProblem(null)
    const pages = scan
      ? Array.from({ length: scanPages }, (_, i) => (longEdge = LONG_EDGE) => scan.pdf.draw(i + 1, longEdge))
      : photos.map((photo) => (longEdge?: number) => photoCanvas(photo.file, photo.turn, longEdge))

    try {
      const text = await readPages(pages, controller.signal, setStage)
      if (controller.signal.aborted) return
      onAdd(
        scan
          ? { ...text, from: 'scan', name: scan.name, pagesRead: scanPages < scan.pdf.pages ? scanPages : null }
          : { ...text, from: 'photos', count: photos.length },
      )
    } catch (error) {
      if (controller.signal.aborted) return
      setStage(null)
      setProblem(readingProblem(error, scan ? [] : photos))
    }
  }

  function cancelReading() {
    stop.current?.abort()
    setStage(null)
  }

  function primary() {
    if (ready) onAdd({ ...ready.text, from: 'file', name: ready.name })
    else void readHere()
  }

  const primaryLabel =
    photos.length > 0
      ? t(photos.length === 1 ? 'upload.readPhotosOne' : 'upload.readPhotos', { n: photos.length })
      : scan
        ? t(scanPages === 1 ? 'upload.readPagesOne' : 'upload.readPages', { n: scanPages })
        : t('upload.add')

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    take(dropped)
  })

  // The button that was pressed may be gone, such as Remove or Cancel. The browser then leaves the focus on the
  // page or on the dialog itself, and the title takes it.
  useEffect(() => {
    const focused = document.activeElement
    // Without scrolling up to it, which could take the progress bar off the screen.
    if (focused === document.body || focused instanceof HTMLDialogElement) title.current?.focus({ preventScroll: true })
  }, [doc, photos, reading, title])

  // Files can be dropped anywhere on the popup. Around it too, so the browser doesn't open one instead.
  const drag = {
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      setOver(!reading)
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      setOver(false)
      take(Array.from(event.dataTransfer.files))
    },
  }

  const choose = () => input.current?.click()
  const empty = !doc && photos.length === 0

  return (
    <dialog {...dialogProps} {...drag} aria-labelledby={titleId} className="card-dialog">
      <div
        className={cx(
          'flex w-full min-w-0 flex-col gap-3.5 overflow-auto overscroll-contain rounded-[20px] border border-line bg-surface px-5 pt-[18px] pb-5 shadow-float *:flex-none',
          'phone:rounded-t-sheet phone:rounded-b-none phone:border-b-0 phone:px-[18px] phone:pt-2 phone:pb-[calc(18px+env(safe-area-inset-bottom,0px))]',
          over && !empty && 'outline-3 -outline-offset-8 outline-accent outline-dashed',
        )}
      >
        <div aria-hidden="true" className="mx-auto hidden h-[5px] w-10 rounded-full bg-line phone:block" />
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} ref={title} tabIndex={-1} className="outline-none">
            {t('upload.title')}
          </h2>
          <button
            type="button"
            aria-label={t('common.close')}
            disabled={reading}
            onClick={onClose}
            className="-my-1 -mr-1.5 grid size-11 flex-none cursor-pointer place-items-center rounded-full bg-sunk text-muted enabled:hover:bg-line enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-42"
          >
            <CrossIcon />
          </button>
        </div>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            take(Array.from(event.target.files ?? []))
            // So choosing the same file again counts.
            event.target.value = ''
          }}
        />

        {empty && <DropZone over={over} limits={limits} onChoose={choose} />}
        {doc && (
          <FilePreview doc={doc} locked={reading} maxPages={limits.maxOcrPages} onChange={choose} onRemove={remove} />
        )}
        {photos.length > 0 && (
          <PhotoGrid photos={photos} locked={reading} max={limits.maxPhotos} onChange={change} onAdd={choose} />
        )}

        {(photos.length > 0 || scan) && (
          <p className="flex items-start gap-1.5 text-[0.84rem] font-semibold text-good">
            <LockIcon className="mt-0.5 size-4" />
            {t('upload.private')}
          </p>
        )}

        {problem && (
          <p role="alert" className="text-[0.88rem] font-semibold text-bad wrap-anywhere">
            {'words' in problem ? problem.words(t) : errorText(t, problem.code)}
          </p>
        )}

        {stage ? (
          <ReadingProgress stage={stage} of={scan ? 'page' : 'photo'} onCancel={cancelReading} />
        ) : (
          <div className="flex flex-wrap justify-end gap-2 phone:*:flex-1">
            <Button variant="ghost" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" disabled={!ready && !scan && photos.length === 0} onClick={primary}>
              {primaryLabel}
            </Button>
          </div>
        )}
      </div>
    </dialog>
  )
}
