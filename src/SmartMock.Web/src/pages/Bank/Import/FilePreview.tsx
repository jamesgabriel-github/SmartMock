/* A chosen document in the upload popup: its file row, and then its text as it will go in the box, or for a
   PDF its pages. A scan says it can be read on the device. */
import { useEffect, useRef } from 'react'
import { Button } from '../../../components/Button'
import { cx } from '../../../components/cx'
import { useT } from '../../../i18n/languageContext'
import { NumberBadge } from './NumberBadge'
import { extensionOf, type BoxText } from './readDocument'
import type { Pdf } from './reading/pdf'

/** The chosen file, how far reading it has got, and the opened PDF when it is one. */
export type Doc = { file: File; read: BoxText | 'reading' | 'scan' | 'failed'; pdf?: Pdf }

type FilePreviewProps = {
  doc: Doc
  /** Its pages are being read, so it can't be changed. */
  locked: boolean
  /** The most pages of a scan that are read. */
  maxPages: number
  onChange: () => void
  onRemove: () => void
}

const PREVIEW_LINES = 40
const THUMBNAILS = 10
/** On the long edge: twice the size shown, so it's sharp. */
const THUMBNAIL_EDGE = 320

const badges: Record<string, string> = { '.pdf': 'bg-bad', '.docx': 'bg-accent', '.txt': 'bg-muted', '.md': 'bg-muted' }

const kinds = {
  '.txt': 'upload.kind.txt',
  '.md': 'upload.kind.md',
  '.pdf': 'upload.kind.pdf',
  '.docx': 'upload.kind.docx',
} as const

const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

export function FilePreview({ doc, locked, maxPages, onChange, onRemove }: FilePreviewProps) {
  const t = useT()
  const { file, read, pdf } = doc
  const extension = extensionOf(file.name) as keyof typeof kinds
  const text = typeof read === 'object' ? read.text : null

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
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
            {pdf && ` · ${t(pdf.pages === 1 ? 'upload.pageCountOne' : 'upload.pageCount', { n: pdf.pages })}`}
          </span>
        </div>
        {!locked && (
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={onChange}>
              {t('upload.change')}
            </Button>
            <Button variant="danger-text" size="sm" onClick={onRemove}>
              {t('upload.remove')}
            </Button>
          </div>
        )}
      </div>

      <p role="status" className="text-[0.84rem] text-muted wrap-anywhere empty:hidden">
        {read === 'reading' ? t('gen.statusFile', { name: file.name }) : ''}
      </p>

      {pdf && <PageStrip key={`${file.name} ${file.size} ${file.lastModified}`} pdf={pdf} />}

      {read === 'scan' && (
        <>
          <p className="rounded-input bg-warn-soft px-3.5 py-2.5 text-[0.84rem] font-medium text-warn">
            {t('upload.scan')} {t('upload.scanOffer', { n: maxPages })}
          </p>
          <p className="text-[0.84rem] text-muted">{t('upload.betterSource')}</p>
        </>
      )}

      {/* A PDF's pages say more than its text would. Without them, if it couldn't be opened, the text does. */}
      {text !== null && !pdf && <TextPreview name={file.name} text={text} />}
      {text !== null && extension === '.pdf' && <p className="text-[0.84rem] text-muted">{t('upload.pdfNote')}</p>}
    </div>
  )
}

/** The text as it will go in the box, so the user sees it first, "*" marks and all. */
function TextPreview({ name, text }: { name: string; text: string }) {
  const t = useT()
  const lines = text.split('\n')

  return (
    <pre
      tabIndex={0}
      role="region"
      aria-label={t('upload.preview', { name })}
      className="max-h-[280px] min-w-0 overflow-auto rounded-lg border border-line bg-surface px-[18px] py-4 font-mono text-[0.8rem] leading-normal whitespace-pre-wrap shadow-raised wrap-anywhere"
    >
      {lines.slice(0, PREVIEW_LINES).join('\n')}
      {lines.length > PREVIEW_LINES ? '\n…' : ''}
    </pre>
  )
}

/** The first pages, small, in a row that scrolls sideways. */
function PageStrip({ pdf }: { pdf: Pdf }) {
  const t = useT()

  return (
    <ol tabIndex={0} aria-label={t('upload.pages')} className="flex gap-2.5 overflow-x-auto px-0.5 py-1">
      {Array.from({ length: Math.min(pdf.pages, THUMBNAILS) }, (_, i) => (
        <PageThumbnail key={i} pdf={pdf} number={i + 1} />
      ))}
    </ol>
  )
}

function PageThumbnail({ pdf, number }: { pdf: Pdf; number: number }) {
  const t = useT()
  const holder = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let gone = false
    pdf.draw(number, THUMBNAIL_EDGE).then(
      (canvas) => {
        if (gone) return
        canvas.className = 'size-full object-contain'
        holder.current?.replaceChildren(canvas)
      },
      // The page stays blank. Reading it would say what's wrong.
      () => {},
    )
    return () => {
      gone = true
    }
  }, [pdf, number])

  return (
    <li className="relative aspect-[3/4] w-[120px] flex-none overflow-hidden rounded-md border border-line bg-surface">
      <div ref={holder} role="img" aria-label={t('upload.page', { n: number })} className="size-full" />
      <NumberBadge n={number} />
    </li>
  )
}
