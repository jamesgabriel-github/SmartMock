import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank, aQuestion } from '../../test/banks'

const nameField = () => screen.getByLabelText('New bank')
const create = () => screen.getByRole('button', { name: 'Create' })
const card = (name: string) => screen.getByRole('link', { name }).closest('li')!

const history = aBank(1, 'Philippine History', { hue: 1 })
const twoQuestions = [aQuestion(10, 1), aQuestion(11, 1, { status: 'draft' })]

describe('Question banks', () => {
  it('says there are no banks yet, and Create waits for a name', async () => {
    fakeApi({ signedIn: true })
    const { user } = renderApp('/banks')

    expect(await screen.findByText('No banks yet. Name one above to start.')).toBeInTheDocument()
    expect(create()).toBeDisabled()

    await user.type(nameField(), '   ')
    expect(create()).toBeDisabled()
  })

  it('creates a bank, says so and opens it', async () => {
    const api = fakeApi({ signedIn: true })
    const { user, router } = renderApp('/banks')
    await screen.findByRole('heading', { name: 'Question banks' })

    await user.type(nameField(), '  Earth Science  ')
    await user.click(create())

    await waitFor(() => expect(router.state.location.pathname).toBe('/banks/1'))
    expect(await screen.findByRole('heading', { name: 'Earth Science', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Bank created')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'POST')).toMatchObject({ path: '/api/banks', body: { name: 'Earth Science' } })
  })

  it('shows each bank with its counts and a ring', async () => {
    fakeApi({ signedIn: true, banks: [history], questions: twoQuestions })
    renderApp('/banks')
    await screen.findByRole('link', { name: 'Philippine History' })

    const shown = card('Philippine History')

    expect(shown).toHaveClass('hue-1')
    expect(shown).toHaveTextContent('1 ready')
    expect(shown).toHaveTextContent('1 draft')
    expect(within(shown).getByRole('img', { name: 'No tests yet' })).toBeInTheDocument()
    expect(within(shown).getByRole('button', { name: 'Take a test' })).toBeEnabled()
  })

  it('marks a shared bank and a copy on their cards', async () => {
    fakeApi({
      signedIn: true,
      banks: [history, aBank(2, 'Biology', { isShared: true, copiedFrom: { ownerName: 'Marco' } })],
    })
    renderApp('/banks')
    await screen.findByRole('link', { name: 'Biology' })

    expect(within(card('Biology')).getByText('Shared by code')).toBeInTheDocument()
    expect(within(card('Biology')).getByText('Copy of Marco’s bank')).toBeInTheDocument()
    expect(card('Philippine History')).not.toHaveTextContent(/Shared by code|Copy of/)
  })

  it('opens a bank from its card', async () => {
    fakeApi({ signedIn: true, banks: [history] })
    const { user, router } = renderApp('/banks')

    await screen.findByRole('link', { name: 'Philippine History' })
    // The share-code field has an Open button of its own.
    await user.click(within(card('Philippine History')).getByRole('button', { name: 'Open' }))

    expect(router.state.location.pathname).toBe('/banks/1')
  })

  it('renames a bank', async () => {
    const api = fakeApi({ signedIn: true, banks: [history] })
    const { user } = renderApp('/banks')

    await user.click(await screen.findByRole('button', { name: 'Rename' }))
    const field = screen.getByLabelText('Bank name')
    expect(field).toHaveFocus()
    expect(field).toHaveValue('Philippine History')
    await user.clear(field)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(field, 'Kasaysayan')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('link', { name: 'Kasaysayan' })).toBeInTheDocument()
    expect(screen.getByText('Bank renamed')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'PATCH')).toMatchObject({ path: '/api/banks/1', body: { name: 'Kasaysayan' } })
    expect(screen.getByRole('button', { name: 'Rename' })).toHaveFocus()
  })

  it('leaves the name alone on Cancel or Escape', async () => {
    const api = fakeApi({ signedIn: true, banks: [history] })
    const { user } = renderApp('/banks')

    await user.click(await screen.findByRole('button', { name: 'Rename' }))
    await user.type(screen.getByLabelText('Bank name'), ' changed')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Rename' }))
    await user.keyboard('{Escape}')

    expect(screen.queryByLabelText('Bank name')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Philippine History' })).toBeInTheDocument()
    expect(api.calls.some((c) => c.method === 'PATCH')).toBe(false)
  })

  it('asks before deleting a bank', async () => {
    const api = fakeApi({ signedIn: true, banks: [history], questions: twoQuestions })
    const { user } = renderApp('/banks')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const confirm = screen.getByRole('alertdialog', { name: 'Delete “Philippine History” and its 2 questions?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(api.calls.some((c) => c.method === 'DELETE')).toBe(false)
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Bank deleted')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Philippine History' })).not.toBeInTheDocument())
    expect(screen.getByText('No banks yet. Name one above to start.')).toBeInTheDocument()
  })

  it('keeps the name and says why when creating fails', async () => {
    fakeApi({ signedIn: true, replies: { 'POST /api/banks': problem(500, 'server_error') } })
    const { user, router } = renderApp('/banks')
    await screen.findByRole('heading', { name: 'Question banks' })

    await user.type(nameField(), 'Biology')
    await user.click(create())

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(nameField()).toHaveValue('Biology')
    expect(router.state.location.pathname).toBe('/banks')
  })

  it('offers to try again when the banks will not load', async () => {
    const api = fakeApi({ signedIn: true, banks: [history], replies: { 'GET /api/banks': problem(500, 'server_error') } })
    const { user } = renderApp('/banks')

    const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 4000 })
    delete api.replies['GET /api/banks']
    await user.click(again)

    expect(await screen.findByRole('link', { name: 'Philippine History' })).toBeInTheDocument()
  })

  it('is in Tagalog for a Tagalog account', async () => {
    fakeApi({ signedIn: true, language: 'tl', banks: [history] })
    renderApp('/banks')

    expect(await screen.findByRole('heading', { name: 'Mga bangko ng tanong' })).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Palitan ang pangalan' })).toBeInTheDocument()
    expect(card('Philippine History')).toHaveTextContent('0 handa')
  })
})
