/* The upload popup of Import a test (docs/05 section 5.6a): drop or choose one file, see the text that will go
   in the box, and add it. A .txt or .md is read here; a .docx or PDF is read by the server, which keeps
   nothing. Mounted only while open. */
import { useEffect, useId, useRef, useState, type DragEvent, type RefObject } from 'react'
import { useFileText } from '../../../api/imports'
import { ApiError } from '../../../api/client'
import { errorCode, errorText } from '../../../api/errorText'
import { Button } from '../../../components/Button'
import { cx } from '../../../components/cx'
import { CrossIcon, UploadIcon } from '../../../components/icons'
import { useModalDialog } from '../../../components/useModalDialog'
import { useT } from '../../../i18n/languageContext'
import type { Translate } from '../../../i18n/t'
import { MAX_UPLOAD_MB, typeList, UPLOAD_TYPES, type Problem } from '../Generate/checkSource'
import { hasFiles } from './files'
import { extensionOf, isPlainFile, readPlainFile, type BoxText } from './readDocument'

/** What goes in the box. */
export type Added = BoxText & { name: string }

type UploadDialogProps = {
  /** Files dropped on the box, which the popup opens with. */
  dropped: File[]
  onAdd: (added: Added) => void
  onClose: () => void
  returnFocusTo: RefObject<HTMLElement | null>
}

/** The chosen file, and its text once it's been read. */
type Doc = { file: File; read: BoxText | 'reading' | 'failed' }

const PREVIEW_LINES = 40

const badges: Record<string, string> = { '.pdf': 'bg-bad', '.docx': 'bg-accent', '.txt': 'bg-muted', '.md': 'bg-muted' }

const kinds = {
  '.txt': 'upload.kind.txt',
  '.md': 'upload.kind.md',
  '.pdf': 'upload.kind.pdf',
  '.docx': 'upload.kind.docx',
} as const

const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

/** What's wrong with the files before any of them is read. */
function filesProblem(files: File[]): Problem | null {
  const other = files.find((file) => !UPLOAD_TYPES.includes(extensionOf(file.name)))
  if (other) return { words: (t) => t('upload.wrongType', { types: typeList, name: other.name }) }
  if (files.length > 1) return { words: (t) => t('upload.oneAtATime') }

  const [file] = files
  if (file.size <= MAX_UPLOAD_MB * 1024 * 1024) return null
  // Rounded up, so a file just over the limit doesn't read as being exactly on it.
  const shown = (Math.ceil((file.size / (1024 * 1024)) * 10) / 10).toFixed(1)
  return { words: (t) => t('upload.tooBig', { name: file.name, size: shown, max: MAX_UPLOAD_MB }) }
}

/** Why a file couldn't be read. A file with no text in it is most often a scanned PDF. */
function readProblem(code: string | null, name: string): Problem {
  if (code !== 'no_text_found') return { code: code ?? 'server_error' }
  const scan = extensionOf(name) === '.pdf'
  return { words: (t: Translate) => t(scan ? 'upload.scan' : 'upload.noText') }
}

export function UploadDialog({ dropped, onAdd, onClose, returnFocusTo }: UploadDialogProps) {
  const t = useT()
  const { dialogProps, title } = useModalDialog(onClose, returnFocusTo)
  const fileText = useFileText()
  const [doc, setDoc] = useState<Doc | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [over, setOver] = useState(false)
  /** Counts the files taken, so an answer about one that's been changed or removed is let go. */
  const latest = useRef(0)
  const input = useRef<HTMLInputElement>(null)
  const titleId = useId()

  async function read(file: File) {
    const turn = ++latest.current
    setDoc({ file, read: 'reading' })

    let outcome: BoxText | { problem: Problem }
    if (isPlainFile(file.name)) {
      const result = await readPlainFile(file)
      outcome = 'code' in result ? { problem: readProblem(result.code, file.name) } : result
    } else {
      try {
        outcome = await fileText.mutateAsync(file)
      } catch (error) {
        const code = error instanceof ApiError ? errorCode(error, ['file']) : null
        outcome = { problem: readProblem(code, file.name) }
      }
    }
    if (turn !== latest.current) return

    if ('problem' in outcome) {
      setDoc({ file, read: 'failed' })
      setProblem(outcome.problem)
    } else {
      setDoc({ file, read: { text: outcome.text, truncated: outcome.truncated } })
    }
  }

  function take(files: File[]) {
    if (files.length === 0) return
    // A file that can't be added leaves the one that's there.
    const wrong = filesProblem(files)
    setProblem(wrong)
    if (!wrong) void read(files[0])
  }

  function remove() {
    latest.current++
    setDoc(null)
    setProblem(null)
  }

  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    take(dropped)
  })

  // The button that was pressed may be gone, such as Remove. The title takes the focus then.
  useEffect(() => {
    if (document.activeElement === document.body) title.current?.focus()
  }, [doc, title])

  // Files can be dropped anywhere on the popup. Around it too, so the browser doesn't open one instead.
  const drag = {
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      setOver(true)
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

  const ready = doc !== null && typeof doc.read === 'object' ? doc.read : null
  const choose = () => input.current?.click()

  return (
    <dialog {...dialogProps} {...drag} aria-labelledby={titleId} className="card-dialog">
      <div
        className={cx(
          'flex w-full min-w-0 flex-col gap-3.5 overflow-auto overscroll-contain rounded-[20px] border border-line bg-surface px-5 pt-[18px] pb-5 shadow-float',
          'phone:rounded-t-sheet phone:rounded-b-none phone:border-b-0 phone:px-[18px] phone:pt-2 phone:pb-[calc(18px+env(safe-area-inset-bottom,0px))]',
          over && doc && 'outline-3 -outline-offset-8 outline-accent outline-dashed',
        )}
      >
        <div aria-hidden="true" className="mx-auto hidden h-[5px] w-10 flex-none rounded-full bg-line phone:block" />
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} ref={title} tabIndex={-1} className="outline-none">
            {t('upload.title')}
          </h2>
          <button
            type="button"
            aria-label={t('common.close')}
            onClick={onClose}
            className="-my-1 -mr-1.5 grid size-11 flex-none cursor-pointer place-items-center rounded-full bg-sunk text-muted hover:bg-line hover:text-ink"
          >
            <CrossIcon />
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept={UPLOAD_TYPES.join(',')}
          aria-hidden="true"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            take(Array.from(event.target.files ?? []))
            // So choosing the same file again counts.
            event.target.value = ''
          }}
        />

        {doc === null ? (
          <DropZone over={over} onChoose={choose} />
        ) : (
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
            <FileRow file={doc.file} onChange={choose} onRemove={remove} />
            <p role="status" className="text-[0.84rem] text-muted wrap-anywhere empty:hidden">
              {doc.read === 'reading' ? t('gen.statusFile', { name: doc.file.name }) : ''}
            </p>
            {ready && <Preview name={doc.file.name} text={ready.text} />}
          </div>
        )}

        {problem && (
          <p role="alert" className="text-[0.88rem] font-semibold text-bad wrap-anywhere">
            {'words' in problem ? problem.words(t) : errorText(t, problem.code)}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 phone:*:flex-1">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" disabled={!ready} onClick={() => ready && onAdd({ ...ready, name: doc!.file.name })}>
            {t('upload.add')}
          </Button>
        </div>
      </div>
    </dialog>
  )
}

function DropZone({ over, onChoose }: { over: boolean; onChoose: () => void }) {
  const t = useT()
  const labelId = useId()
  const hintId = useId()

  return (
    <button
      type="button"
      onClick={onChoose}
      aria-labelledby={labelId}
      aria-describedby={hintId}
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
        {t('upload.hint', { n: MAX_UPLOAD_MB })}
      </span>
    </button>
  )
}

function FileRow({ file, onChange, onRemove }: { file: File; onChange: () => void; onRemove: () => void }) {
  const t = useT()
  const extension = extensionOf(file.name) as keyof typeof kinds

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2.5 rounded-xl border-[1.5px] border-line px-3 py-2.5">
      <span
        aria-hidden="true"
        className={cx(
          'grid h-13 w-11 flex-none place-items-center rounded-lg text-[0.68rem] font-extrabold tracking-wide text-on-accent uppercase',
          badges[extension],
        )}
      >
        {extension.slice(1)}
      </span>
      <div className="flex min-w-0 flex-1 basis-32 flex-col">
        <b className="truncate" title={file.name}>
          {file.name}
        </b>
        <span className="text-[0.84rem] text-muted">
          {t(kinds[extension])} · {size(file.size)}
        </span>
      </div>
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" onClick={onChange}>
          {t('upload.change')}
        </Button>
        <Button variant="danger-text" size="sm" onClick={onRemove}>
          {t('upload.remove')}
        </Button>
      </div>
    </div>
  )
}

/** The text as it will go in the box, so the user sees it first, "*" marks and all. */
function Preview({ name, text }: { name: string; text: string }) {
  const t = useT()
  const lines = text.split('\n')

  return (
    <>
      <pre
        tabIndex={0}
        role="region"
        aria-label={t('upload.preview', { name })}
        className="max-h-[280px] min-w-0 overflow-auto rounded-lg border border-line bg-surface px-[18px] py-4 font-mono text-[0.8rem] leading-normal whitespace-pre-wrap shadow-raised wrap-anywhere"
      >
        {lines.slice(0, PREVIEW_LINES).join('\n')}
        {lines.length > PREVIEW_LINES ? '\n…' : ''}
      </pre>
      {extensionOf(name) === '.pdf' && <p className="text-[0.84rem] text-muted">{t('upload.pdfNote')}</p>}
    </>
  )
}
