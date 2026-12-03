import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, problem, renderApp } from '../../../test/app'
import { aBank, aQuestion, aShare } from '../../../test/banks'

const history = aBank(1, 'Philippine History', { hue: 1 })
const twoReady = [aQuestion(10, 1), aQuestion(11, 1), aQuestion(12, 1, { status: 'draft' })]
/** Dec 1 at 10 in the morning in Manila. */
const now = '2026-12-01T10:00:00+08:00'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(now))
})
afterEach(() => vi.useRealTimers())

const panel = () => screen.getByRole('region', { name: 'Share this bank' })
const button = (name: string) => within(panel()).getByRole('button', { name })
const code = () => within(panel()).getByRole('group', { name: /^Share code/ })
const band = (name: 'Share' | 'Shared') => screen.getByRole('button', { name, expanded: false })

async function open(options: Parameters<typeof fakeApi>[0] = {}, shared = false) {
  const api = fakeApi({ signedIn: true, banks: [history], questions: twoReady, ...options })
  const app = renderApp('/banks/1')
  await app.user.click(await screen.findByRole('button', { name: shared ? 'Shared' : 'Share' }))
  return { api, ...app }
}

const changes = (api: ReturnType<typeof fakeApi>) =>
  api.calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`)

describe('the share panel with sharing off', () => {
  it('explains sharing, and counts only the Ready questions', async () => {
    await open()

    expect(panel()).toHaveTextContent(
      'Anyone with the code can take a test from this bank, even without an account. People who are signed in can also save their own copy.',
    )
    const facts = within(panel()).getAllByRole('listitem')
    expect(facts.map((fact) => fact.textContent)).toEqual([
      'Only your 2 Ready questions are shared. Drafts stay private.',
      'People see your first name and the bank name, nothing else about you.',
      'Sharing turns off by itself after 30 days unless you keep it on, and you can turn it off anytime. Copies people already saved stay theirs.',
    ])
    expect(button('Turn on sharing')).toBeEnabled()
  })

  it('says "question" for one', async () => {
    await open({ questions: [aQuestion(10, 1)] })

    expect(panel()).toHaveTextContent('Only your 1 Ready question is shared.')
  })

  it('waits for a Ready question', async () => {
    await open({ questions: [aQuestion(10, 1, { status: 'draft' })] })

    expect(button('Turn on sharing')).toBeDisabled()
    expect(button('Turn on sharing')).toHaveAccessibleDescription('Mark some questions Ready first.')
  })

  it('opens and closes from the band, and gives the focus back', async () => {
    const { user } = await open()
    const share = screen.getByRole('button', { name: 'Share', expanded: true })

    await user.click(button('Close'))

    expect(screen.queryByRole('region', { name: 'Share this bank' })).not.toBeInTheDocument()
    expect(share).toHaveFocus()

    await user.click(share)
    expect(panel()).toBeInTheDocument()
    await user.click(share)
    expect(screen.queryByRole('region', { name: 'Share this bank' })).not.toBeInTheDocument()
  })

  it('turns sharing on and shows the code', async () => {
    const { api, user } = await open()

    await user.click(button('Turn on sharing'))

    expect(await screen.findByText('Sharing turned on')).toBeInTheDocument()
    expect(changes(api)).toEqual(['POST /api/banks/1/share'])
    expect(code()).toHaveTextContent('K7QX-4M2P')
    expect(code()).toHaveAccessibleName('Share code K7QX-4M2P')
    expect(button('Copy code')).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Shared', expanded: true })).toBeInTheDocument()
    expect(panel()).toHaveTextContent('Sharing on since Dec 1 · saved as a copy 0 times · shares 2 Ready questions')
    expect(panel()).toHaveTextContent('Sharing turns off by itself on Dec 31.')
    // Turned on today, so keeping it on wouldn't move the date.
    expect(within(panel()).queryByRole('button', { name: /Keep sharing/ })).not.toBeInTheDocument()
  })

  it('says why sharing could not be turned on', async () => {
    const { user } = await open({ replies: { 'POST /api/banks/1/share': problem(409, 'share_no_ready') } })

    await user.click(button('Turn on sharing'))

    expect(await screen.findByText('Mark some questions Ready first.')).toBeInTheDocument()
    expect(button('Turn on sharing')).toBeInTheDocument()
  })
})

describe('the share panel with sharing on', () => {
  const shared = (daysOld = 0, copies = 0) => ({ shares: { 1: aShare('K7QX4M2P', daysOld, copies) } })

  it('copies the code with its dash, and the link', async () => {
    const { user } = await open(shared(), true)

    await user.click(button('Copy code'))
    expect(await screen.findByText('Code copied')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('K7QX-4M2P')

    await user.click(button('Copy link'))
    expect(await screen.findByText('Link copied')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('https://smartmock.example/s/K7QX4M2P')
  })

  it('selects the code when the browser will not copy', async () => {
    const { user } = await open(shared(), true)
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('blocked'))

    await user.click(button('Copy link'))

    expect(await screen.findByText('Couldn’t copy. The code is selected, so copy it yourself.')).toBeInTheDocument()
    expect(window.getSelection()?.toString()).toBe('K7QX-4M2P')
  })

  it('counts the copies', async () => {
    await open(shared(4, 1), true)

    expect(panel()).toHaveTextContent('Sharing on since Nov 27 · saved as a copy 1 time · shares 2 Ready questions')
  })

  it.each([
    ['2026-12-05T00:10:00+08:00', 'Sharing turns off by itself on Dec 5.', 'text-muted'],
    ['2026-12-04T23:50:00+08:00', 'Sharing turns off by itself in 3 days, on Dec 4.', 'text-warn'],
    ['2026-12-03T00:10:00+08:00', 'Sharing turns off by itself in 2 days, on Dec 3.', 'text-warn'],
    // Already December 2 in Manila, though not yet in UTC.
    ['2026-12-02T00:10:00+08:00', 'Sharing turns off by itself tomorrow, on Dec 2.', 'text-warn'],
    ['2026-12-01T23:50:00+08:00', 'Sharing turns off by itself today, on Dec 1.', 'text-warn'],
  ])('ending at %s, says: %s', async (expiresAt, line, color) => {
    await open({ shares: { 1: { ...aShare(), expiresAt } } }, true)

    const ends = within(panel()).getByText(/Sharing turns off by itself/)
    expect(ends).toHaveTextContent(line)
    expect(ends).toHaveClass(color)
  })

  it('keeps sharing on for 30 days from today, with the same code', async () => {
    const { api, user } = await open(shared(10), true)

    await user.click(button('Keep sharing until Dec 31'))

    expect(await screen.findByText('Sharing now stays on until Dec 31.')).toBeInTheDocument()
    expect(changes(api)).toEqual(['POST /api/banks/1/share/extend'])
    expect(code()).toHaveTextContent('K7QX-4M2P')
    await waitFor(() => expect(within(panel()).queryByRole('button', { name: /Keep sharing/ })).not.toBeInTheDocument())
    expect(button('Make a new code')).toHaveFocus()
  })

  it('makes a new code', async () => {
    const { api, user } = await open(shared(10), true)

    await user.click(button('Make a new code'))

    expect(await screen.findByText('New code made. The old one no longer works.')).toBeInTheDocument()
    expect(changes(api)).toEqual(['POST /api/banks/1/share/renew'])
    expect(code()).toHaveTextContent('M3NP-7RST')
    expect(panel()).toHaveTextContent('Sharing turns off by itself on Dec 31.')
  })

  it('asks before turning sharing off', async () => {
    const { api, user } = await open(shared(), true)

    await user.click(button('Turn off sharing'))
    const confirm = within(panel()).getByRole('alertdialog')
    expect(confirm).toHaveAccessibleName(
      'Turn off sharing? The code stops working right away. Copies already saved are not affected.',
    )
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(button('Turn off sharing')).toHaveFocus()
    expect(changes(api)).toEqual([])

    await user.click(button('Turn off sharing'))
    await user.click(button('Turn off'))

    expect(await screen.findByText('Sharing turned off')).toBeInTheDocument()
    expect(changes(api)).toEqual(['DELETE /api/banks/1/share'])
    expect(button('Turn on sharing')).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Share', expanded: true })).toBeInTheDocument()
  })

  it('shows sharing as off when it ended while the panel was open', async () => {
    const { api, user } = await open(shared(10), true)
    delete api.store.shares[1]

    await user.click(button('Make a new code'))

    expect(await screen.findByText('Sharing is off for this bank. Turn it on to get a code.')).toBeInTheDocument()
    expect(button('Turn on sharing')).toBeInTheDocument()
  })

  it('asks for the bank again as it opens', async () => {
    const api = fakeApi({ signedIn: true, banks: [history], questions: twoReady, ...shared() })
    const { user } = renderApp('/banks/1')
    await screen.findByRole('button', { name: 'Shared' })
    // Its time ran out after the page was loaded.
    delete api.store.shares[1]

    await user.click(band('Shared'))

    expect(await within(panel()).findByRole('button', { name: 'Turn on sharing' })).toBeInTheDocument()
  })

  it('speaks Tagalog, with the dates', async () => {
    fakeApi({ signedIn: true, language: 'tl', banks: [history], questions: twoReady, ...shared() })
    const { user } = renderApp('/banks/1')

    await user.click(await screen.findByRole('button', { name: 'Naibahagi' }))

    const tagalog = screen.getByRole('region', { name: 'Ibahagi ang bangkong ito' })
    expect(tagalog).toHaveTextContent('Kusang mag-o-off ang pagbabahagi sa Dis 31.')
    expect(within(tagalog).getByRole('button', { name: 'Kopyahin ang code' })).toBeInTheDocument()
  })
})
