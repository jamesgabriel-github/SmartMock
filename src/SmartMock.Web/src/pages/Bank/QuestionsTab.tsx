/* The Questions tab (docs/05 section 5.4): the toolbar with its filter, and the cards with the editor among
   them. The filter is ?filter=draft or ready, so it can be linked to and survives a refresh. Select mode puts
   a bar under the toolbar and a tick box on each card, to mark several ready or delete them together. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDeleteQuestions, useMarkAllReady, useMarkQuestionsReady, useQuestions, type QuestionStatus } from '../../api/questions'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { SelectIcon } from '../../components/icons'
import { LoadError } from '../../components/LoadError'
import { Tabs } from '../../components/Tabs'
import { useToast } from '../../components/toastContext'
import { useT } from '../../i18n/languageContext'
import { QuestionCard } from './QuestionCard'
import { QuestionEditor } from './QuestionEditor'
import { SelectBar } from './SelectBar'

type Filter = 'all' | QuestionStatus

const filters = [
  ['all', 'bank.filterAll'],
  ['draft', 'bank.filterDraft'],
  ['ready', 'bank.filterReady'],
] as const

const card = (root: HTMLElement | null, id: number) => root?.querySelector<HTMLElement>(`[data-question="${id}"]`)

/** Where the focus goes when there's nothing better: the filter that's on. The page doesn't jump to it. */
const focusFilter = (root: HTMLElement | null) =>
  root?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true })

/** Select all, the first thing in the select bar. */
const focusSelectAll = (root: HTMLElement | null) =>
  root?.querySelector<HTMLElement>('[role="toolbar"] input')?.focus({ preventScroll: true })

const focusIsLost = () => !document.activeElement || document.activeElement === document.body

export function QuestionsTab({ bankId }: { bankId: number }) {
  const t = useT()
  const toast = useToast()
  const showError = useErrorToast()
  const questions = useQuestions(bankId)
  const markAll = useMarkAllReady(bankId)
  const markPicked = useMarkQuestionsReady(bankId)
  const removePicked = useDeleteQuestions(bankId)
  const [search, setSearch] = useSearchParams()
  const asked = search.get('filter')
  const filter: Filter = asked === 'draft' || asked === 'ready' ? asked : 'all'
  /** The editor that's open: a new question, or the id of the one being edited. */
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  /** The editor just closed, whose button gets the focus back. */
  const [closed, setClosed] = useState<number | 'new' | null>(null)
  /** Select mode: picking questions to mark ready or delete together. */
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set())
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  /** The delete was cancelled or failed, so its button gets the focus back. */
  const [cancelledDelete, setCancelledDelete] = useState(false)
  /** Select mode just ended, so the Select button gets the focus back. */
  const [leftSelecting, setLeftSelecting] = useState(false)
  /** The card that may be about to leave the list, and the one after it. */
  const leaving = useRef<{ id: number; next: number | undefined } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const writeButton = useRef<HTMLButtonElement>(null)
  const markAllButton = useRef<HTMLButtonElement>(null)

  const all = questions.data ?? []
  const drafts = all.filter((q) => q.status === 'draft').length
  const counts: Record<Filter, number> = { all: all.length, draft: drafts, ready: all.length - drafts }
  // The card being edited stays, whatever the filter, so nothing typed is lost.
  const shown = all.filter((q) => filter === 'all' || q.status === filter || q.id === editing)
  // A bank with nothing left has nothing to pick, whatever ended its questions.
  const selectMode = selecting && all.length > 0
  // Only what's on the page is ever sent, never a pick that the filter or an earlier change has hidden.
  const chosen = selectMode ? shown.filter((q) => picked.has(q.id)) : []
  const chosenDrafts = chosen.filter((q) => q.status === 'draft')
  const canReady = chosenDrafts.filter((q) => q.answer).length

  // Write a question stays on the page while its editor is open. A card's Edit button is new again, unless
  // the filter now hides the card.
  useEffect(() => {
    if (editing !== null || closed === null) return
    if (closed === 'new') writeButton.current?.focus()
    else if (!card(root.current, closed)) focusFilter(root.current)
  }, [editing, closed])

  // A card that leaves takes the focus with it, so the next card gets it. Someone who has moved on is left alone.
  useEffect(() => {
    const gone = leaving.current
    if (!gone || shown.some((q) => q.id === gone.id)) return
    leaving.current = null
    if (!focusIsLost()) return
    const next = gone.next === undefined ? null : card(root.current, gone.next)
    if (next) next.focus({ preventScroll: true })
    else focusFilter(root.current)
  })

  const leaveSelecting = useCallback(() => {
    setSelecting(false)
    setPicked(new Set())
    setConfirmingDelete(false)
    setLeftSelecting(true)
  }, [])

  // Escape closes the delete question first, then select mode.
  useEffect(() => {
    if (!selecting) return
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      if (confirmingDelete) {
        setConfirmingDelete(false)
        setCancelledDelete(true)
      } else leaveSelecting()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selecting, confirmingDelete, leaveSelecting])

  function choose(next: Filter) {
    // Cards that come back with another filter mustn't take the focus.
    setClosed(null)
    leaving.current = null
    // A pick the new filter hides would still be there when it comes back, and nobody would see it.
    setPicked(new Set())
    setConfirmingDelete(false)
    setSearch(
      (current) => {
        if (next === 'all') current.delete('filter')
        else current.set('filter', next)
        return current
      },
      { replace: true },
    )
  }

  function close(saved: boolean) {
    // A hand-written question is Ready, so the Drafts filter would hide the one just added.
    if (saved && editing === 'new' && filter === 'draft') choose('all')
    setClosed(editing)
    setEditing(null)
  }

  async function markAllReady() {
    if (markAll.isPending) return
    try {
      const { updated, needAnswer } = await markAll.mutateAsync()
      const marked = t(updated === 1 ? 'bank.markedOne' : 'bank.marked', { n: updated })
      const need = needAnswer > 0 && t(needAnswer === 1 ? 'bank.needAnswerOne' : 'bank.needAnswer', { n: needAnswer })
      toast(need ? `${marked}. ${need}` : marked)
      // The button goes once there are no drafts.
      if (focusIsLost() || document.activeElement === markAllButton.current) focusFilter(root.current)
    } catch (error) {
      showError(error)
    }
  }

  function startSelecting() {
    setPicked(new Set())
    setConfirmingDelete(false)
    setCancelledDelete(false)
    setLeftSelecting(false)
    setSelecting(true)
  }

  function toggle(id: number) {
    setConfirmingDelete(false)
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  function toggleAll() {
    setConfirmingDelete(false)
    setPicked(chosen.length === shown.length ? new Set() : new Set(shown.map((q) => q.id)))
  }

  async function markChosenReady() {
    if (markPicked.isPending || canReady === 0) return
    try {
      const { updated, needAnswer } = await markPicked.mutateAsync(chosenDrafts.map((q) => q.id))
      const marked = t(updated === 1 ? 'bank.markedReadyOne' : 'bank.markedReadyMany', { n: updated })
      const need = needAnswer > 0 && t(needAnswer === 1 ? 'bank.needAnswerOne' : 'bank.needAnswer', { n: needAnswer })
      toast(need ? `${marked}. ${need}` : marked)
      setPicked(new Set())
      // Mark ready has nothing to change now.
      focusSelectAll(root.current)
    } catch (error) {
      showError(error)
    }
  }

  async function deleteChosen() {
    if (removePicked.isPending) return
    try {
      const { deleted } = await removePicked.mutateAsync(chosen.map((q) => q.id))
      toast(t(deleted === 1 ? 'question.deleted' : 'bank.deletedMany', { n: deleted }))
      setPicked(new Set())
      setCancelledDelete(false)
      // The buttons just pressed are going. With nothing left to pick, select mode goes too.
      if (all.length - deleted <= 0) {
        setSelecting(false)
        focusFilter(root.current)
      } else focusSelectAll(root.current)
    } catch (error) {
      setCancelledDelete(true)
      showError(error)
    }
    setConfirmingDelete(false)
  }

  if (!questions.data) return questions.isError ? <LoadError onRetry={() => void questions.refetch()} /> : null

  return (
    <div ref={root} className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Tabs<Filter>
          pressed
          label={t('bank.filter')}
          value={filter}
          options={filters.map(([value, text]) => ({
            value,
            label: (
              <>
                {t(text)} <span className="num text-muted">{counts[value]}</span>
              </>
            ),
          }))}
          onChange={choose}
          className="max-w-full [&>button]:flex-auto"
        />
        {/* The buttons stay together: at the right, or under the filter on a phone. Select mode has its own bar. */}
        {!selectMode && (
          <div className="ml-auto flex flex-wrap justify-end gap-2 phone:ml-0 phone:justify-start">
            {all.length > 0 && (
              <Button
                size="sm"
                autoFocus={leftSelecting}
                disabled={editing !== null}
                title={editing !== null ? t('bank.selectBlocked') : undefined}
                onClick={startSelecting}
              >
                <SelectIcon />
                {t('bank.select')}
              </Button>
            )}
            {drafts > 0 && (
              <Button ref={markAllButton} size="sm" onClick={() => void markAllReady()}>
                {t('bank.markAll')}
              </Button>
            )}
            <Button ref={writeButton} variant="primary" size="sm" onClick={() => setEditing('new')}>
              {t('bank.write')}
            </Button>
          </div>
        )}
      </div>
      {selectMode && (
        <SelectBar
          shown={shown.length}
          picked={chosen.length}
          canReady={canReady}
          pickedDrafts={chosenDrafts.length}
          confirming={confirmingDelete}
          cancelledConfirm={cancelledDelete}
          busy={markPicked.isPending || removePicked.isPending}
          onToggleAll={toggleAll}
          onMarkReady={() => void markChosenReady()}
          onAskDelete={() => setConfirmingDelete(true)}
          onConfirmDelete={() => void deleteChosen()}
          onCancelDelete={() => {
            setConfirmingDelete(false)
            setCancelledDelete(true)
          }}
          onDone={leaveSelecting}
        />
      )}
      {editing === 'new' && <QuestionEditor bankId={bankId} onDone={close} />}
      {shown.length === 0 ? (
        editing !== 'new' && <EmptyState>{t(all.length === 0 ? 'bank.empty' : 'bank.filterEmpty')}</EmptyState>
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
          {shown.map((question, index) =>
            editing === question.id ? (
              <li key={question.id} className="min-w-0">
                <QuestionEditor bankId={bankId} question={question} onDone={close} />
              </li>
            ) : (
              <QuestionCard
                key={question.id}
                question={question}
                index={index}
                focusEdit={closed === question.id}
                onEdit={() => setEditing(question.id)}
                selection={selectMode ? { picked: picked.has(question.id), onToggle: () => toggle(question.id) } : undefined}
                onLeaving={() => {
                  leaving.current = { id: question.id, next: shown[index + 1]?.id }
                }}
              />
            ),
          )}
        </ul>
      )}
    </div>
  )
}
