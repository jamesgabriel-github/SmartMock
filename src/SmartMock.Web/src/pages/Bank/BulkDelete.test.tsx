import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Question } from '../../api/questions'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank, aQuestion } from '../../test/banks'

const history = aBank(1, 'Philippine History', { hue: 1 })

const draft = (id: number) => aQuestion(id, 1, { prompt: `Draft ${id}`, status: 'draft', origin: 'basic', rule: 'definition', score: 0.8 })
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

const filter = (name: string) =>
  within(screen.getByRole('group', { name: 'Which questions to show' })).getByRole('button', {
    name: new RegExp(`^${name} \\d`),
  })

const cards = () => screen.queryAllByRole('listitem')
const prompts = () => cards().map((card) => card.querySelector('p')?.textContent)
const tick = (prompt: string) => screen.getByRole('checkbox', { name: prompt })
const button = (name: string) => screen.getByRole('button', { name })
const bar = () => screen.getByRole('group', { name: 'Selected questions' })
const deletes = (api: Awaited<ReturnType<typeof open>>['api']) => api.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/questions/delete'))

async function startSelecting() {
  const app = await open()
  await app.user.click(button('Select'))
  return app
}

describe('picking questions to delete', () => {
  it('gives each card a tick box and takes its buttons away', async () => {
    const { user } = await open()
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)

    await user.click(button('Select'))

    expect(screen.getAllByRole('checkbox')).toHaveLength(4)
    expect(within(bar()).getByText('0 selected')).toBeInTheDocument()
    expect(within(bar()).getByRole('button', { name: 'Delete selected' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark all drafts ready' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Write a question' })).not.toBeInTheDocument()
    expect(button('Select all')).toHaveFocus()
  })

  it('picks a question by its tick box or anywhere on its card', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(screen.getByText('Ready 13'))

    expect(tick('Draft 14')).toBeChecked()
    expect(tick('Ready 13')).toBeChecked()
    expect(tick('Draft 12')).not.toBeChecked()
    expect(within(bar()).getByText('2 selected')).toBeInTheDocument()

    await user.click(tick('Draft 14'))
    expect(tick('Draft 14')).not.toBeChecked()
    expect(within(bar()).getByText('1 selected')).toBeInTheDocument()
  })

  it('selects all, and clears', async () => {
    const { user } = await startSelecting()

    await user.click(button('Select all'))
    expect(within(bar()).getByText('4 selected')).toBeInTheDocument()

    await user.click(button('Clear'))
    expect(within(bar()).getByText('0 selected')).toBeInTheDocument()
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0)
  })

  it('deletes only the picked questions, after asking', async () => {
    const { api, user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(tick('Draft 12'))
    await user.click(button('Delete selected'))

    expect(within(screen.getByRole('alertdialog')).getByText('Delete 2 questions?')).toBeInTheDocument()
    expect(deletes(api)).toHaveLength(0)

    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('2 questions deleted')).toBeInTheDocument()
    expect(deletes(api)).toMatchObject([{ path: '/api/banks/1/questions/delete', body: { ids: [14, 12] } }])
    expect(prompts()).toEqual(['Ready 13', 'Ready 11'])
    expect(filter('All')).toHaveAccessibleName('All 2')
    // Still picking, with nothing picked.
    expect(within(bar()).getByText('0 selected')).toBeInTheDocument()
    await waitFor(() => expect(filter('All')).toHaveFocus())
  })

  it('keeps everything when the delete is cancelled', async () => {
    const { api, user } = await startSelecting()

    await user.click(tick('Ready 11'))
    await user.click(button('Delete selected'))
    await user.click(button('Cancel'))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(tick('Ready 11')).toBeChecked()
    expect(button('Delete selected')).toHaveFocus()
    expect(deletes(api)).toHaveLength(0)
    expect(cards()).toHaveLength(4)
  })

  it('asks about one question the way a single delete does', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Ready 11'))
    await user.click(button('Delete selected'))

    expect(within(screen.getByRole('alertdialog')).getByText('Delete this question?')).toBeInTheDocument()

    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Question deleted')).toBeInTheDocument()
  })

  it('selects all of the filter that is on, and no others', async () => {
    const { api, user } = await open({ path: '/banks/1?filter=draft' })

    await user.click(button('Select'))
    await user.click(button('Select all'))
    expect(within(bar()).getByText('2 selected')).toBeInTheDocument()
    await user.click(button('Delete selected'))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    await screen.findByText('2 questions deleted')
    expect(deletes(api)).toMatchObject([{ body: { ids: [14, 12] } }])
    expect(filter('Ready')).toHaveAccessibleName('Ready 2')
    expect(screen.getByText('Nothing in this filter.')).toBeInTheDocument()
  })

  it('drops the picks when the filter changes', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(tick('Ready 13'))
    await user.click(filter('Drafts'))

    expect(within(bar()).getByText('0 selected')).toBeInTheDocument()
    await user.click(filter('All'))
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0)
  })

  it('leaves select mode with Done, and gives the focus back to Select', async () => {
    const { user } = await startSelecting()

    await user.click(tick('Draft 14'))
    await user.click(button('Done'))

    expect(screen.queryAllByRole('checkbox')).toHaveLength(0)
    expect(screen.queryByRole('group', { name: 'Selected questions' })).not.toBeInTheDocument()
    expect(within(cards()[0]).getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(button('Select')).toHaveFocus()

    // The earlier pick doesn't come back.
    await user.click(button('Select'))
    expect(within(bar()).getByText('0 selected')).toBeInTheDocument()
  })

  it('leaves select mode when the last question is deleted', async () => {
    const { user } = await open({ questions: [ready(11), ready(10)] })

    await user.click(button('Select'))
    await user.click(button('Select all'))
    await user.click(button('Delete selected'))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('2 questions deleted')).toBeInTheDocument()
    expect(screen.getByText(/No questions yet/)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Selected questions' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Select' })).not.toBeInTheDocument()
    expect(button('Write a question')).toBeInTheDocument()
  })

  it('says why a delete didn’t work, and keeps the picks', async () => {
    const { user } = await open({
      replies: { replies: { 'POST /api/banks/1/questions/delete': problem(500, 'server_error') } },
    })

    await user.click(button('Select'))
    await user.click(tick('Draft 14'))
    await user.click(button('Delete selected'))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(cards()).toHaveLength(4)
    expect(tick('Draft 14')).toBeChecked()
    expect(button('Delete selected')).toHaveFocus()
  })

  it('can’t start selecting while a question is being edited', async () => {
    const { user } = await open()

    await user.click(within(cards()[0]).getByRole('button', { name: 'Edit' }))
    expect(button('Select')).toBeDisabled()
    await user.click(button('Cancel'))
    expect(button('Select')).toBeEnabled()
  })

  it('has no Select button in a bank with no questions', async () => {
    await open({ questions: [] })

    expect(screen.queryByRole('button', { name: 'Select' })).not.toBeInTheDocument()
  })

  it('speaks Tagalog', async () => {
    fakeApi({ signedIn: true, language: 'tl', banks: [history], questions: mixed })
    const { user } = renderApp('/banks/1')

    await user.click(await screen.findByRole('button', { name: 'Pumili' }))
    await user.click(screen.getByRole('button', { name: 'Piliin lahat' }))

    expect(screen.getByText('4 ang napili')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Burahin ang napili' }))

    expect(within(screen.getByRole('alertdialog')).getByText('Burahin ang 4 tanong?')).toBeInTheDocument()
  })
})
