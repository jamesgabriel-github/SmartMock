import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Question } from '../../api/questions'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank, aQuestion } from '../../test/banks'
import { PHONE_WIDTH, setScreenWidth } from '../../test/screen'

const history = aBank(1, 'Philippine History', { hue: 1 })

const draft = (id: number, more: Partial<Question> = {}) =>
  aQuestion(id, 1, { prompt: `Draft ${id}`, status: 'draft', origin: 'basic', rule: 'definition', score: 0.8, ...more })
const ready = (id: number, more: Partial<Question> = {}) => aQuestion(id, 1, { prompt: `Ready ${id}`, ...more })

// Two drafts and a ready question, newest first.
const mixed = [draft(12), ready(11), draft(10)]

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
const cardOf = (prompt: string) => screen.getByText(prompt).closest('li')!
const inCard = (prompt: string, name: string) => within(cardOf(prompt)).getByRole('button', { name })
const markAll = () => screen.queryByRole('button', { name: 'Mark all drafts ready' })
const mainNav = () => screen.getByRole('navigation', { name: 'Main' })
const banksLink = () => within(mainNav()).getByRole('link', { name: /^Banks/ })
const changes = (api: Awaited<ReturnType<typeof open>>['api']) => api.calls.filter((c) => c.method !== 'GET')

describe('the question filter', () => {
  it('counts each kind, and shows all of them at first', async () => {
    await open()

    expect(filter('All')).toHaveAccessibleName('All 3')
    expect(filter('Drafts')).toHaveAccessibleName('Drafts 2')
    expect(filter('Ready')).toHaveAccessibleName('Ready 1')
    expect(filter('All')).toHaveAttribute('aria-pressed', 'true')
    expect(prompts()).toEqual(['Draft 12', 'Ready 11', 'Draft 10'])
  })

  it('keeps the choice in the address', async () => {
    const { router, user, api } = await open()

    await user.click(filter('Drafts'))
    expect(router.state.location.search).toBe('?filter=draft')
    expect(filter('Drafts')).toHaveAttribute('aria-pressed', 'true')
    expect(prompts()).toEqual(['Draft 12', 'Draft 10'])

    await user.click(filter('Ready'))
    expect(router.state.location.search).toBe('?filter=ready')
    expect(prompts()).toEqual(['Ready 11'])

    await user.click(filter('All'))
    expect(router.state.location.search).toBe('')
    expect(cards()).toHaveLength(3)
    // The list that's loaded is filtered; nothing new is asked for.
    expect(api.calls.filter((c) => c.path.startsWith('/api/banks/1/questions'))).toHaveLength(1)
  })

  it.each([
    ['/banks/1?filter=draft', 2],
    ['/banks/1?filter=ready', 1],
    ['/banks/1?filter=nonsense', 3],
  ])('opens %s', async (path, count) => {
    await open({ path })

    expect(cards()).toHaveLength(count)
  })

  it('survives a visit to Generate drafts', async () => {
    const { router, user } = await open({ path: '/banks/1?filter=draft' })

    await user.click(screen.getByRole('tab', { name: 'Generate drafts' }))
    await user.click(screen.getByRole('tab', { name: 'Questions' }))

    expect(router.state.location.search).toBe('?filter=draft')
    expect(cards()).toHaveLength(2)
  })

  it('says when nothing matches', async () => {
    await open({ path: '/banks/1?filter=draft', questions: [ready(11)] })

    expect(screen.getByText('Nothing in this filter.')).toBeInTheDocument()
  })

  it('says a bank with no questions is empty, whatever the filter', async () => {
    await open({ path: '/banks/1?filter=draft', questions: [] })

    expect(screen.getByText('No questions yet. Write one, open Generate drafts to make them from your notes, or Import a test you already have.')).toBeInTheDocument()
    expect(filter('All')).toHaveAccessibleName('All 0')
  })

  it('keeps the question being edited, with what was typed', async () => {
    const { user } = await open()

    await user.click(inCard('Ready 11', 'Edit'))
    await user.type(screen.getByLabelText('Question'), ' changed')
    await user.click(filter('Drafts'))

    expect(screen.getByLabelText('Question')).toHaveValue('Ready 11 changed')
    expect(cards()).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(prompts()).toEqual(['Draft 12', 'Draft 10'])
    expect(filter('Drafts')).toHaveFocus()
  })

  it('doesn’t give the focus to a card that comes back with another filter', async () => {
    const { user } = await open()

    await user.click(inCard('Ready 11', 'Edit'))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(filter('Drafts'))
    await user.click(filter('All'))

    expect(filter('All')).toHaveFocus()
  })

  it('switches to All after writing a question under Drafts, so it can be seen', async () => {
    const { router, user } = await open({ path: '/banks/1?filter=draft' })

    await user.click(screen.getByRole('button', { name: 'Write a question' }))
    await user.type(screen.getByLabelText('Question'), 'Written now')
    await user.type(screen.getByLabelText('Correct answer'), 'Yes')
    await user.click(screen.getByRole('button', { name: 'Save question' }))

    expect(await screen.findByText('Written now')).toBeInTheDocument()
    expect(router.state.location.search).toBe('')
    expect(screen.getByRole('button', { name: 'Write a question' })).toHaveFocus()
  })

  it.each(['draft', 'ready'])('stays on %s when that question is cancelled', async (kind) => {
    const { router, user } = await open({ path: `/banks/1?filter=${kind}` })

    await user.click(screen.getByRole('button', { name: 'Write a question' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(router.state.location.search).toBe(`?filter=${kind}`)
  })
})

describe('reviewing drafts', () => {
  it('shows a generated question’s rule and score', async () => {
    await open({ questions: [draft(10, { rule: 'alsoKnownAs', score: 0.5 })] })

    const card = cards()[0]
    expect(within(card).getByText('Draft')).toBeInTheDocument()
    expect(within(card).getByText('Generated · Also known as · 0.50')).toBeInTheDocument()
    expect(within(card).queryByText('Written by hand')).not.toBeInTheDocument()
  })

  it('sets drafts apart with their own edge', async () => {
    await open()

    expect(cardOf('Draft 12')).toHaveClass('border-dashed')
    expect(cardOf('Ready 11')).not.toHaveClass('border-dashed')
  })

  it('marks a draft ready, keeping the focus on its button', async () => {
    const { api, user } = await open()

    await user.click(inCard('Draft 12', 'Mark ready'))

    await waitFor(() => expect(filter('Drafts')).toHaveAccessibleName('Drafts 1'))
    expect(filter('Ready')).toHaveAccessibleName('Ready 2')
    expect(inCard('Draft 12', 'Back to draft')).toHaveFocus()
    expect(changes(api)).toMatchObject([{ method: 'PATCH', path: '/api/questions/12/status', body: { status: 'ready' } }])
    // The band's counts follow.
    expect(screen.getByRole('heading', { name: 'Philippine History' }).parentElement).toHaveTextContent('2 ready·1 draft')
  })

  it('puts a ready question back to draft', async () => {
    const { api, user } = await open()

    await user.click(inCard('Ready 11', 'Back to draft'))

    await waitFor(() => expect(filter('Drafts')).toHaveAccessibleName('Drafts 3'))
    expect(inCard('Ready 11', 'Mark ready')).toBeInTheDocument()
    expect(changes(api)[0].body).toEqual({ status: 'draft' })
  })

  it('moves on to the next card when one leaves the filter, and to the filter after the last', async () => {
    const { user } = await open({ path: '/banks/1?filter=draft' })

    await user.click(inCard('Draft 12', 'Mark ready'))

    await waitFor(() => expect(prompts()).toEqual(['Draft 10']))
    expect(cardOf('Draft 10')).toHaveFocus()

    await user.click(inCard('Draft 10', 'Mark ready'))

    expect(await screen.findByText('Nothing in this filter.')).toBeInTheDocument()
    expect(filter('Drafts')).toHaveFocus()
  })

  it('moves on to the next card after a delete', async () => {
    const { user } = await open()

    await user.click(inCard('Draft 12', 'Delete'))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(prompts()).toEqual(['Ready 11', 'Draft 10']))
    expect(cardOf('Ready 11')).toHaveFocus()
  })

  it('says why a status didn’t change, and leaves it', async () => {
    const { user } = await open({
      replies: { replies: { 'PATCH /api/questions/12/status': problem(500, 'server_error') } },
    })

    await user.click(inCard('Draft 12', 'Mark ready'))

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(inCard('Draft 12', 'Mark ready')).toBeInTheDocument()
    expect(filter('Drafts')).toHaveAccessibleName('Drafts 2')
  })

  it('marks every draft ready at once', async () => {
    const { api, user } = await open({ path: '/banks/1?filter=draft' })

    await user.click(markAll()!)

    expect(await screen.findByText('2 drafts marked Ready')).toBeInTheDocument()
    expect(await screen.findByText('Nothing in this filter.')).toBeInTheDocument()
    expect(markAll()).not.toBeInTheDocument()
    expect(filter('Ready')).toHaveAccessibleName('Ready 3')
    await waitFor(() => expect(filter('Drafts')).toHaveFocus())
    expect(changes(api)).toMatchObject([{ method: 'POST', path: '/api/banks/1/questions/mark-all-ready' }])
  })

  it('counts one draft as one', async () => {
    const { user } = await open({ questions: [draft(10)] })

    await user.click(markAll()!)

    expect(await screen.findByText('1 draft marked Ready')).toBeInTheDocument()
  })

  it('offers Mark all only when there are drafts', async () => {
    await open({ questions: [ready(11)] })

    expect(markAll()).not.toBeInTheDocument()
  })

  it('says why Mark all didn’t work', async () => {
    const { user } = await open({
      replies: { replies: { 'POST /api/banks/1/questions/mark-all-ready': problem(500, 'server_error') } },
    })

    await user.click(markAll()!)

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(filter('Drafts')).toHaveAccessibleName('Drafts 2')
  })

  it('speaks Tagalog', async () => {
    fakeApi({ signedIn: true, language: 'tl', banks: [history], questions: mixed })
    renderApp('/banks/1')

    expect(await screen.findByRole('button', { name: 'Gawing Handa lahat ng burador' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lahat 3' })).toBeInTheDocument()
    expect(within(cardOf('Draft 12')).getByRole('button', { name: 'Gawing Handa' })).toBeInTheDocument()
    expect(within(cardOf('Ready 11')).getByRole('button', { name: 'Ibalik sa burador' })).toBeInTheDocument()
    expect(within(cardOf('Draft 12')).getByText('Ginawa ng SmartMock · Kahulugan · 0.80')).toBeInTheDocument()
  })
})

describe('the drafts badge on Banks', () => {
  const twoBanks = (questions: Question[]) => ({
    signedIn: true,
    banks: [history, aBank(2, 'Biology')],
    questions,
  })

  it('totals the drafts in every bank', async () => {
    fakeApi(twoBanks([draft(10), ready(11), draft(12, { bankId: 2 }), draft(13, { bankId: 2 })]))
    renderApp('/')

    await waitFor(() => expect(banksLink()).toHaveAccessibleName('Banks 3 drafts to review'))
    expect(within(banksLink()).getByText('3')).toHaveAttribute('aria-hidden', 'true')
  })

  it('counts one draft as one', async () => {
    fakeApi(twoBanks([draft(10)]))
    renderApp('/')

    await waitFor(() => expect(banksLink()).toHaveAccessibleName('Banks 1 draft to review'))
  })

  it('is on the tab bar on phones', async () => {
    setScreenWidth(PHONE_WIDTH)
    fakeApi(twoBanks([draft(10), draft(12, { bankId: 2 })]))
    renderApp('/')

    await waitFor(() => expect(mainNav()).toHaveAttribute('data-tabbar'))
    await waitFor(() => expect(within(mainNav()).getByRole('link', { name: /drafts/ })).toHaveTextContent('2Banks 2 drafts to review'))
  })

  it('goes down as drafts are accepted, and then goes away', async () => {
    const { user } = await open()
    await waitFor(() => expect(banksLink()).toHaveAccessibleName('Banks 2 drafts to review'))

    await user.click(inCard('Draft 12', 'Mark ready'))
    await waitFor(() => expect(banksLink()).toHaveAccessibleName('Banks 1 draft to review'))

    await user.click(markAll()!)
    await waitFor(() => expect(banksLink()).toHaveAccessibleName('Banks'))
    expect(banksLink()).toHaveTextContent(/^Banks$/)
  })

  it('speaks Tagalog', async () => {
    fakeApi({ ...twoBanks([draft(10), draft(12)]), language: 'tl' })
    renderApp('/')

    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Mga Bangko 2 burador na susuriin' })).toBeInTheDocument(),
    )
  })
})
