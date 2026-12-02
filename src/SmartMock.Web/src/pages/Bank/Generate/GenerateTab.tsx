/* The Generate drafts tab (docs/05 section 5.6): choose a source, wait for its job, watch the scan and pick
   which questions to keep. Leaving the tab forgets a run that wasn't saved. */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../../api/client'
import { errorCode, errorText } from '../../../api/errorText'
import { isFinished, useSource, useStartSource, type NewSource, type SourceKind } from '../../../api/sources'
import { useErrorToast } from '../../../api/useErrorToast'
import { Button } from '../../../components/Button'
import { Field } from '../../../components/Field'
import { LoadError } from '../../../components/LoadError'
import { Tabs } from '../../../components/Tabs'
import { useT } from '../../../i18n/languageContext'
import {
  fileProblem,
  MAX_PAGE_MB,
  MAX_UPLOAD_MB,
  textProblem,
  typeList,
  UPLOAD_TYPES,
  urlProblem,
  type Problem,
} from './checkSource'
import { GeneratedResult } from './GeneratedResult'
import { Scan } from './Scan'

type GenerateTabProps = { bankId: number; onSaved: () => void }

type Run = { id: number; kind: SourceKind; fileName: string }

export function GenerateTab({ bankId, onSaved }: GenerateTabProps) {
  const t = useT()
  const showError = useErrorToast()
  const start = useStartSource(bankId)
  const [kind, setKind] = useState<SourceKind>('text')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [run, setRun] = useState<Run | null>(null)
  /** The run whose scan has finished replaying. */
  const [replayed, setReplayed] = useState<number | null>(null)
  /** Set by "Edit and generate again", so the text area gets the focus once it's there. */
  const editing = useRef(false)
  const textArea = useRef<HTMLTextAreaElement>(null)

  const source = useSource(run?.id ?? null)
  const found = run ? source.data : undefined
  const lost = run !== null && !found && source.error instanceof ApiError && source.error.status === 404
  const done = found?.status === 'done'
  const waiting = start.isPending || (run !== null && !lost && !(found && isFinished(found)))
  const replaying = done && replayed !== found.id
  const finishReplay = useCallback(() => setReplayed(run?.id ?? null), [run?.id])

  const jobError = found?.status === 'failed' ? (found.errorCode ?? 'generation_failed') : lost ? 'not_found' : null
  const message = problem
    ? 'words' in problem
      ? problem.words(t)
      : errorText(t, problem.code)
    : jobError
      ? errorText(t, jobError)
      : null

  useEffect(() => {
    if (!editing.current) return
    editing.current = false
    textArea.current?.focus()
    textArea.current?.scrollIntoView?.({ block: 'center' })
  }, [run, kind])

  function change(next: SourceKind) {
    setKind(next)
    setProblem(null)
    // The file input starts empty again, so the file chosen before can't stay behind it.
    setFile(null)
  }

  function choose(chosen: File | null) {
    setFile(chosen)
    setProblem(chosen ? fileProblem(chosen) : null)
  }

  function request(): [NewSource, Problem | null] {
    if (kind === 'text') return [{ kind, text }, textProblem(text)]
    if (kind === 'url') return [{ kind, url: url.trim() }, urlProblem(url)]
    return [{ kind, file: file! }, fileProblem(file)]
  }

  async function generate(event: FormEvent) {
    event.preventDefault()
    if (waiting || replaying) return

    const [next, wrong] = request()
    setRun(null)
    setReplayed(null)
    setProblem(wrong)
    if (wrong) return

    try {
      const { sourceId } = await start.mutateAsync(next)
      setRun({ id: sourceId, kind: next.kind, fileName: next.kind === 'file' ? next.file.name : '' })
    } catch (error) {
      if (error instanceof ApiError && error.code === 'validation_failed') {
        const code = errorCode(error, ['text', 'url', 'file'])
        setProblem({ code: code ?? 'server_error' })
      } else {
        showError(error)
      }
    }
  }

  function edit(read: string) {
    setKind('text')
    setText(read)
    setFile(null)
    setProblem(null)
    setRun(null)
    editing.current = true
  }

  // While the request is on its way there's no run yet, so what's on the form says what's happening.
  const working = run ?? { kind, fileName: file?.name ?? '' }
  const status =
    found?.status === 'generating' || working.kind === 'text'
      ? t('gen.statusMaking')
      : working.kind === 'url'
        ? t('gen.statusUrl')
        : t('gen.statusFile', { name: working.fileName })

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-[18px]">
      <form
        onSubmit={(event) => void generate(event)}
        aria-label={t('bank.generate')}
        noValidate
        className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-card border border-line bg-surface p-[18px]"
      >
        <Tabs<SourceKind>
          label={t('gen.sourceLabel')}
          value={kind}
          options={[
            { value: 'text', label: t('gen.text') },
            { value: 'url', label: t('gen.url') },
            { value: 'file', label: t('gen.file') },
          ]}
          onChange={change}
          className="max-w-full justify-self-start [&>button]:flex-auto"
        />

        {kind === 'text' && (
          <textarea
            ref={textArea}
            aria-label={t('gen.textLabel')}
            rows={7}
            value={text}
            placeholder={t('gen.textPlaceholder')}
            onChange={(e) => setText(e.target.value)}
          />
        )}
        {kind === 'url' && (
          <Field label={t('gen.urlLabel')} hint={t('gen.urlHint', { n: MAX_PAGE_MB })}>
            {(control) => (
              <input
                {...control}
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={url}
                placeholder="https://"
                onChange={(e) => setUrl(e.target.value)}
              />
            )}
          </Field>
        )}
        {kind === 'file' && (
          <Field label={t('gen.fileLabel')} hint={t('gen.fileHint', { types: typeList, n: MAX_UPLOAD_MB })}>
            {(control) => (
              <input
                {...control}
                type="file"
                accept={UPLOAD_TYPES.join(',')}
                onChange={(e) => choose(e.target.files?.[0] ?? null)}
              />
            )}
          </Field>
        )}

        {message && (
          <p role="alert" className="text-[0.88rem] font-semibold text-bad wrap-anywhere">
            {message}
          </p>
        )}
        {run && !found && source.isError && !lost && <LoadError onRetry={() => void source.refetch()} />}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" size="big" disabled={waiting || replaying}>
            {t(waiting ? 'gen.working' : replaying ? 'gen.reading' : 'gen.button')}
          </Button>
          {/* Always there, so a screen reader hears each new line. */}
          <p role="status" className="min-w-0 text-[0.84rem] text-muted wrap-anywhere">
            {waiting ? status : ''}
          </p>
        </div>
        <p className="text-[0.84rem] text-muted">{t('gen.note')}</p>
      </form>

      {done && found.result && (
        <>
          <Scan
            key={found.id}
            sentences={found.sentences ?? []}
            used={new Set(found.result.questions.map((q) => q.source.sentenceIndex))}
            skipped={new Set(found.result.skipped.map((s) => s.sentenceIndex))}
            done={!replaying}
            onDone={finishReplay}
          />
          {!replaying && (
            <GeneratedResult
              key={`result-${found.id}`}
              bankId={bankId}
              source={found}
              onSaved={onSaved}
              onEditText={edit}
            />
          )}
        </>
      )}
    </div>
  )
}
