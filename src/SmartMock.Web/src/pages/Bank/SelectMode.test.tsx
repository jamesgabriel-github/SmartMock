import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Question } from '../../api/questions'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank, aQuestion } from '../../test/banks'

const history = aBank(1, 'Philippine History', { hue: 1 })

const draft = (id: number, more: Partial<Question> = {}) =>
  aQuestion(id, 1, { prompt: `Draft ${id}`, status: 'draft', origin: 'basic', rule: 'definition', score: 0.8, ...more })
const ready = (id: number) => aQuestion(id, 1, { prompt: `Ready ${id}` })

// Two drafts and two ready questions, newest first.
const mixed = [draft(14), ready(13), draft(12), ready(11)]

type Options = { path?: string; questions?: Question[]; replies?: Parameters<typeof fakeApi>[0] }

async function open({ path = '/banks/1', questions = mixed, replies = {} }: Options = {}) {
  const api = fakeApi({ signedIn: true, banks: [history], questions, ...replies })
  const app = renderApp(path)
  await screen.findByRole('button', { name: 'Write a question' })
  return { api, ...app }
}

type Opened = Awaited<ReturnType<typeof open>>

const filter = (name: string) =>
  within(screen.getByRole('group', { name: 'Which questions to show' })).getByRole('button', {
    name: new RegExp(`^${name} \\d`),
  })

const cards = () => screen.queryAllByRole('listitem')
const tick = (prompt: string) => screen.getByRole('checkbox', { name: `Select: ${prompt}` })
const selectAll = () => screen.getByRole('checkbox', { name: 'Select all' })
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const bar = () => screen.getByRole('toolbar', { name: 'Selected questions' })
const markReady = () => within(bar()).getByRole('button', { name: /^Mark ready/ })
const deleteButton = () => within(bar()).getByRole('button', { name: 'Delete' })
const confirm = () => screen.getByRole('alertdialog')
const calls = (api: Opened['api'], end: string) =>
  api.calls.filter((c) => c.method === 'POST' && c.path.endsWith(`/questions/${end}`))

async function startSelecting(options?: Options) {
  const app = await open(options)
  await app.user.click(button('Select'))
  return app
}

describe('select mode', () => {
  it('gives each card a tick box and takes its buttons away', async () => {
    const { user } = await open()
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)

    await user.click(button('Select'))

    expect(screen.getAllByRole('checkbox')).toHaveLength(5)
    expect(bar()).toHaveTextContent('0 selected')
    expect(deleteButton()).toBeDisabled()
    expect(markReady()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark all drafts ready' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Write a question' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Select' })).not.toBeInTheDocument()
    expect(selectAll()).toHaveFocus()
    // Each card is a label for its own tick box.
    expect(tick('Draft 14').closest('label')).toBe(screen.getByText('Draft 14').closest('label'))
  })

  it('is only offered when there are questions, and not while a question is being edited', async () => {
    const { user } = await open()

    await user.click(within(cards()[0]).getByRole('button', { name: 'Edit' }))
    expect(button('Select')).toBeDisabled()
    expect(button('Select')).toHaveAttribute('title', 'Save or cancel the question you’re editing first')
    await user.click(button('Cancel'))
    expect(button('Select')).toBeEnabled()
  })

  it('has no Select button in a bank with no questions', async () => {
    await open({ questions: [] })

    expect(screen.queryByRole('button', { name: 'Select' })).not.toBeInTheDocument()
  })

  it('picks a question by its tick box or anywhere on its card', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(screen.getByText('Ready 13'))

    expect(tick('Draft 14')).toBeChecked()
    expect(tick('Ready 13')).toBeChecked()
    expect(tick('Draft 12')).not.toBeChecked()
    expect(bar()).toHaveTextContent('2 selected')

    await user.click(tick('Draft 14'))
    expect(tick('Draft 14')).not.toBeChecked()
    expect(bar()).toHaveTextContent('1 selected')
  })

  it('selects all, shows a half tick for some, and unticks everything when all are picked', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    expect(selectAll()).toBePartiallyChecked()

    await user.click(selectAll())
    expect(bar()).toHaveTextContent('4 selected')
    expect(selectAll()).toBeChecked()

    await user.click(selectAll())
    expect(bar()).toHaveTextContent('0 selected')
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0)
  })

  it('selects all of the filter that is on, and no others', async () => {
    const { api, user } = await open({ path: '/banks/1?filter=draft' })

    await user.click(button('Select'))
    await user.click(selectAll())
    expect(bar()).toHaveTextContent('2 selected')
    await user.click(deleteButton())
    await user.click(within(confirm()).getByRole('button', { name: 'Delete 2' }))

    await screen.findByText('2 questions deleted')
    expect(calls(api, 'delete')).toMatchObject([{ path: '/api/banks/1/questions/delete', body: { ids: [14, 12] } }])
    expect(filter('Ready')).toHaveAccessibleName('Ready 2')
    expect(screen.getByText('Nothing in this filter.')).toBeInTheDocument()
    // Still picking, with the filter that's on.
    expect(bar()).toBeInTheDocument()
  })

  it('drops the picks when the filter changes, and keeps select mode', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(tick('Ready 13'))
    await user.click(filter('Drafts'))

    expect(bar()).toHaveTextContent('0 selected')
    await user.click(filter('All'))
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0)
  })

  it('marks the picked drafts Ready, says how many, and clears the picks', async () => {
    const { api, user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(tick('Draft 12'))
    await user.click(tick('Ready 11'))
    // The count is of the drafts that will change, not of everything picked.
    expect(markReady()).toHaveAccessibleName('Mark ready 2')
    await user.click(markReady())

    expect(await screen.findByText('2 questions marked Ready')).toBeInTheDocument()
    expect(calls(api, 'mark-ready')).toMatchObject([{ body: { ids: [14, 12] } }])
    expect(filter('Drafts')).toHaveAccessibleName('Drafts 0')
    expect(bar()).toHaveTextContent('0 selected')
    expect(markReady()).toBeDisabled()
    expect(selectAll()).toHaveFocus()
  })

  it('says "1 question" for one, and which picked drafts still need an answer', async () => {
    const { user } = await startSelecting({ questions: [draft(14), draft(13, { answer: '' }), ready(12)] })

    await user.click(tick('Draft 14'))
    await user.click(tick('Draft 13'))
    await user.click(markReady())

    expect(await screen.findByText('1 question marked Ready. 1 still needs an answer.')).toBeInTheDocument()
    // The draft without an answer is still a draft.
    expect(filter('Drafts')).toHaveAccessibleName('Drafts 1')
  })

  it('says why Mark ready is off', async () => {
    const { user } = await startSelecting({ questions: [draft(14, { answer: '' }), ready(13)] })

    await user.click(tick('Ready 13'))
    expect(markReady()).toBeDisabled()
    expect(bar()).toHaveTextContent('These are already Ready')

    await user.click(tick('Ready 13'))
    await user.click(tick('Draft 14'))
    expect(markReady()).toBeDisabled()
    expect(bar()).toHaveTextContent('Add the answers first')
    expect(bar()).not.toHaveTextContent('These are already Ready')

    // Nothing picked, nothing to explain.
    await user.click(tick('Draft 14'))
    expect(bar()).not.toHaveTextContent('Add the answers first')
  })

  it('deletes only the picked questions, after asking', async () => {
    const { api, user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(tick('Draft 12'))
    await user.click(deleteButton())

    expect(within(confirm()).getByText('Delete 2 questions?')).toBeInTheDocument()
    expect(calls(api, 'delete')).toHaveLength(0)
    // The buttons give way to the question.
    expect(within(bar()).queryByRole('button', { name: /^Mark ready/ })).not.toBeInTheDocument()

    await user.click(within(confirm()).getByRole('button', { name: 'Delete 2' }))

    expect(await screen.findByText('2 questions deleted')).toBeInTheDocument()
    expect(calls(api, 'delete')).toMatchObject([{ path: '/api/banks/1/questions/delete', body: { ids: [14, 12] } }])
    expect(cards()).toHaveLength(2)
    expect(screen.getByText('Ready 13')).toBeInTheDocument()
    expect(screen.queryByText('Draft 14')).not.toBeInTheDocument()
    expect(filter('All')).toHaveAccessibleName('All 2')
    // Still picking, with nothing picked.
    expect(bar()).toHaveTextContent('0 selected')
    expect(selectAll()).toHaveFocus()
  })

  it('keeps everything when the delete is cancelled, or when a card is picked meanwhile', async () => {
    const { api, user } = await startSelecting()

    await user.click(tick('Ready 11'))
    await user.click(deleteButton())
    await user.click(button('Cancel'))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(tick('Ready 11')).toBeChecked()
    expect(deleteButton()).toHaveFocus()

    await user.click(deleteButton())
    await user.click(tick('Ready 13'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(calls(api, 'delete')).toHaveLength(0)
    expect(cards()).toHaveLength(4)
  })

  it('asks about one question the way a single delete does', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Ready 11'))
    await user.click(deleteButton())

    expect(within(confirm()).getByText('Delete this question?')).toBeInTheDocument()

    await user.click(within(confirm()).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Question deleted')).toBeInTheDocument()
  })

  it('leaves select mode when the last question is deleted', async () => {
    const { user } = await open({ questions: [ready(11), ready(10)] })

    await user.click(button('Select'))
    await user.click(selectAll())
    await user.click(deleteButton())
    await user.click(within(confirm()).getByRole('button', { name: 'Delete 2' }))

    expect(await screen.findByText('2 questions deleted')).toBeInTheDocument()
    expect(screen.getByText(/No questions yet/)).toBeInTheDocument()
    expect(screen.queryByRole('toolbar', { name: 'Selected questions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Select' })).not.toBeInTheDocument()
    expect(button('Write a question')).toBeInTheDocument()
  })

  it('says why a change didn’t work, and keeps the picks', async () => {
    const { user } = await open({
      replies: {
        replies: {
          'POST /api/banks/1/questions/delete': problem(500, 'server_error'),
          'POST /api/banks/1/questions/mark-ready': problem(500, 'server_error'),
        },
      },
    })

    await user.click(button('Select'))
    await user.click(tick('Draft 14'))
    await user.click(markReady())
    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(tick('Draft 14')).toBeChecked()

    await user.click(deleteButton())
    await user.click(within(confirm()).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
    expect(cards()).toHaveLength(4)
    expect(tick('Draft 14')).toBeChecked()
    expect(deleteButton()).toHaveFocus()
  })

  it('leaves with Done and gives the focus back to Select', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(button('Done'))

    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('toolbar', { name: 'Selected questions' })).not.toBeInTheDocument()
    expect(within(cards()[0]).getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(button('Select')).toHaveFocus()

    // The earlier pick doesn't come back.
    await user.click(button('Select'))
    expect(bar()).toHaveTextContent('0 selected')
  })

  it('closes the delete question with Escape first, then leaves with the next Escape', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(deleteButton())
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(bar()).toBeInTheDocument()
    expect(tick('Draft 14')).toBeChecked()
    expect(deleteButton()).toHaveFocus()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('toolbar', { name: 'Selected questions' })).not.toBeInTheDocument()
    expect(button('Select')).toHaveFocus()
  })

  it('leaves when the tab changes', async () => {
    const { user } = await startSelecting()

    await user.click(screen.getByRole('tab', { name: 'Generate drafts' }))
    await user.click(screen.getByRole('tab', { name: 'Questions' }))

    expect(screen.queryByRole('toolbar', { name: 'Selected questions' })).not.toBeInTheDocument()
    expect(button('Select')).toBeInTheDocument()
  })

  it('sends a pick of more than 500 in batches and adds the counts up', async () => {
    const many = Array.from({ length: 502 }, (_, n) => ready(1000 - n))
    const { api, user } = await startSelecting({ questions: many })

    await user.click(selectAll())
    await user.click(deleteButton())
    await user.click(within(confirm()).getByRole('button', { name: 'Delete 502' }))

    expect(await screen.findByText('502 questions deleted')).toBeInTheDocument()
    expect(calls(api, 'delete').map((c) => (c.body as { ids: number[] }).ids.length)).toEqual([500, 2])
    // 502 cards take a while to draw.
  }, 30_000)

  it('speaks Tagalog', async () => {
    fakeApi({ signedIn: true, language: 'tl', banks: [history], questions: mixed })
    const { user } = renderApp('/banks/1')

    await user.click(await screen.findByRole('button', { name: 'Pumili' }))
    await user.click(screen.getByRole('checkbox', { name: 'Piliin lahat' }))

    expect(screen.getByRole('toolbar', { name: 'Mga napiling tanong' })).toHaveTextContent('4 napili')

    await user.click(within(screen.getByRole('toolbar')).getByRole('button', { name: 'Burahin' }))

    expect(within(screen.getByRole('alertdialog')).getByText('Burahin ang 4 na tanong?')).toBeInTheDocument()
  })
})
