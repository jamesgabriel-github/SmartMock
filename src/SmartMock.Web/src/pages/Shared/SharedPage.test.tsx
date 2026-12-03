import { focusManager, onlineManager } from '@tanstack/react-query'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { fakeApi, homeHeading, problem, renderApp } from '../../test/app'
import { aBank } from '../../test/banks'
import { PHONE_WIDTH, setScreenWidth } from '../../test/screen'
import { aPreview, aSharedQuestion } from '../../test/shares'

const PREVIEW = 'GET /api/shared/K7QX4M2P'
const COPY = 'POST /api/shared/K7QX4M2P/copy'

const ok = (body: unknown) => ({ status: 200, body })
const dead = problem(404, 'share_not_found')
const blocked = (seconds: number) => ({ ...problem(429, 'share_tries_used'), headers: { 'Retry-After': String(seconds) } })

type Options = Parameters<typeof fakeApi>[0]

function open(options: Options = {}, path = '/s/K7QX4M2P') {
  const api = fakeApi({ signedIn: true, ...options, replies: { [PREVIEW]: ok(aPreview()), ...options.replies } })
  return { api, ...renderApp(path) }
}

type Api = ReturnType<typeof fakeApi>

const asked = (api: Api) => api.calls.filter((c) => c.path.startsWith('/api/shared/')).map((c) => `${c.method} ${c.path}`)
const main = () => screen.getByRole('main')
const heading = (name: string) => screen.findByRole('heading', { name, level: 1 })
const button = (name: string) => screen.getByRole('button', { name })
const noButton = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()

/** The tab is left and come back to, and the network drops and returns. */
function comeBack() {
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    onlineManager.setOnline(false)
    onlineManager.setOnline(true)
  })
}

afterEach(() => {
  focusManager.setFocused(undefined)
  onlineManager.setOnline(true)
})

describe('a shared bank’s preview', () => {
  it('shows whose it is, what’s in it and the questions, without answers', async () => {
    open()
    await heading('Philippine History')

    expect(main()).toHaveTextContent('Shared bank · code K7QX-4M2P')
    expect(main()).toHaveTextContent('Shared by Marco · 3 questions · 2 objective · 1 enumeration')
    expect(main()).not.toHaveTextContent('true or false')
    const questions = within(main()).getAllByRole('listitem')
    expect(questions.map((q) => q.textContent)).toEqual([
      '1.Objective · MC or IDWho became the first President of the Philippines in 1899?Answers stay hidden until you take the test.',
      '2.Objective · ID onlyWho wrote Noli Me Tangere?Answers stay hidden until you take the test.',
      '3.EnumerationName the branches.Answers stay hidden until you take the test.',
    ])
    expect(screen.getByRole('link', { name: 'All banks' })).toHaveAttribute('href', '/banks')
    expect(main()).toHaveTextContent('A saved copy is yours to edit. Marco won’t see your answers or scores.')
    expect(button('Take a test')).toBeEnabled()
    expect(button('Save a copy to my banks')).toBeEnabled()
    noButton('Open my copy')
  })

  it('says "question" for one', async () => {
    open({ replies: { [PREVIEW]: ok(aPreview({ questions: [aSharedQuestion(1, { format: 'trueFalse' })] })) } })
    await heading('Philippine History')

    expect(main()).toHaveTextContent('Shared by Marco · 1 question · 1 true or false')
  })

  it('goes to test setup', async () => {
    const { user, router } = open()
    await heading('Philippine History')

    await user.click(button('Take a test'))

    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/test/new')
  })

  it('offers another copy, and the one already saved', async () => {
    const { user, router } = open({
      banks: [aBank(7, 'Philippine History')],
      replies: { [PREVIEW]: ok(aPreview({ myCopyBankId: 7 })) },
    })
    await heading('Philippine History')

    expect(button('Save another copy')).toBeEnabled()
    await user.click(button('Open my copy'))

    expect(router.state.location.pathname).toBe('/banks/7')
  })

  it('tells the owner it’s their own, with nothing to save', async () => {
    open({ replies: { [PREVIEW]: ok(aPreview({ isOwner: true })) } })
    await heading('Philippine History')

    expect(main()).toHaveTextContent('This is your own bank. This is what people with the code see.')
    expect(main()).not.toHaveTextContent('A saved copy')
    expect(button('Take a test')).toBeEnabled()
    noButton(/^Save/)
  })

  it('can’t be tested or saved with no Ready questions', async () => {
    open({ replies: { [PREVIEW]: ok(aPreview({ questions: [] })) } })
    await heading('Philippine History')

    expect(button('Take a test')).toBeDisabled()
    expect(button('Take a test')).toHaveAccessibleDescription('This bank has no Ready questions yet.')
    expect(button('Save a copy to my banks')).toBeDisabled()
    expect(within(main()).queryByRole('list')).not.toBeInTheDocument()
  })

  it.each([
    ['desktop', undefined],
    ['phone', PHONE_WIDTH],
  ])('is under Banks in the %s navigation', async (_, width) => {
    if (width) setScreenWidth(width)
    open()
    await heading('Philippine History')

    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('link', { name: /^Banks/ })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('writes the address with the plain code', async () => {
    const { api, router } = open({}, '/s/k7qx-4m2p')
    await heading('Philippine History')

    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
    expect(asked(api)).toEqual([PREVIEW])
  })

  it('doesn’t ask about an address that can’t be a code', async () => {
    const { api } = open({}, '/s/K7QX0O1I')

    expect(await heading('This code doesn’t work.')).toBeInTheDocument()
    expect(asked(api)).toEqual([])
  })

  it('can be tried again when it would not load', async () => {
    const { api, user } = open({ replies: { [PREVIEW]: problem(429, 'rate_limited') } })
    expect(await screen.findByText('Too many tries. Wait a while and try again.')).toBeInTheDocument()

    api.replies[PREVIEW] = ok(aPreview())
    await user.click(button('Try again'))

    expect(await heading('Philippine History')).toBeInTheDocument()
  })

  it('is in Tagalog when the app is', async () => {
    open({ language: 'tl' })
    await heading('Philippine History')

    expect(main()).toHaveTextContent('Ibinahagi ni Marco · 3 tanong · 2 obhetibo · 1 pag-iisa-isa')
    expect(button('Mag-save ng kopya sa mga bangko ko')).toBeInTheDocument()
  })
})

describe('a code that opens nothing', () => {
  it('says it doesn’t work, and is never asked about again', async () => {
    const { api, router } = open({ replies: { [PREVIEW]: dead } })

    expect(await heading('This code doesn’t work.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Sharing may be off or may have ended, or the owner made a new code. Ask them for the current one.',
    )
    expect(screen.getByRole('link', { name: 'All banks' })).toHaveAttribute('href', '/banks')

    comeBack()
    await act(() => router.navigate('/banks'))
    await act(() => router.navigate('/s/K7QX4M2P'))
    expect(await heading('This code doesn’t work.')).toBeInTheDocument()
    await act(() => router.navigate('/s/K7QX4M2P/test/new'))
    expect(await heading('This code doesn’t work.')).toBeInTheDocument()

    expect(asked(api)).toEqual([PREVIEW])
  })

  it.each([
    [3600, 'Wait 60 minutes before trying another code.'],
    [61, 'Wait 2 minutes before trying another code.'],
    [40, 'Wait 1 minute before trying another code.'],
  ])('says how long a block of %i seconds lasts', async (seconds, text) => {
    open({ replies: { [PREVIEW]: blocked(seconds) } })

    expect(await heading('Too many codes didn’t work.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(`${text} Check the code with the person who shared it.`)
  })

  it('asks about a blocked code again only when the page is opened again', async () => {
    const { api, router } = open({ replies: { [PREVIEW]: blocked(60) } })
    await heading('Too many codes didn’t work.')

    comeBack()
    expect(asked(api)).toEqual([PREVIEW])

    api.replies[PREVIEW] = ok(aPreview())
    await act(() => router.navigate('/banks'))
    await act(() => router.navigate('/s/K7QX4M2P'))

    expect(await heading('Philippine History')).toBeInTheDocument()
  })

  it('takes the place of a preview whose code has stopped working', async () => {
    const { api } = open()
    await heading('Philippine History')

    api.replies[PREVIEW] = dead
    comeBack()

    expect(await heading('This code doesn’t work.')).toBeInTheDocument()
    const times = asked(api).length
    comeBack()
    expect(asked(api)).toHaveLength(times)
  })
})

describe('saving a copy', () => {
  it('saves it once, says how many questions, and opens it', async () => {
    const { api, router } = open({
      banks: [aBank(7, 'Philippine History')],
      replies: { [COPY]: { status: 201, body: { bankId: 7 } } },
    })
    await heading('Philippine History')

    // A double tap, both before any answer.
    fireEvent.click(button('Save a copy to my banks'))
    fireEvent.click(button('Save a copy to my banks'))

    expect(await screen.findByText('Saved 3 questions to your banks')).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/banks/7'))
    expect(asked(api).filter((c) => c === COPY)).toHaveLength(1)
  })

  it.each([
    ['copy_own_bank', 'This is your own bank.'],
    ['no_ready_questions', 'This bank has no Ready questions yet.'],
    ['rate_limited', 'Too many tries. Wait a while and try again.'],
  ])('says why it was refused with %s, and reads the bank again', async (code, text) => {
    const { api, user, router } = open({ replies: { [COPY]: problem(code === 'rate_limited' ? 429 : 409, code) } })
    await heading('Philippine History')

    await user.click(button('Save a copy to my banks'))

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
    await waitFor(() => expect(asked(api)).toEqual([PREVIEW, COPY, PREVIEW]))
  })

  it.each([
    ['dead', dead, 'This code doesn’t work.'],
    ['blocked', blocked(600), 'Too many codes didn’t work.'],
  ])('changes the page when the code is found %s, without asking again', async (_, reply, title) => {
    const { api, user } = open({ replies: { [COPY]: reply } })
    await heading('Philippine History')

    await user.click(button('Save a copy to my banks'))

    expect(await heading(title)).toBeInTheDocument()
    expect(asked(api)).toEqual([PREVIEW, COPY])
    // The page says it, so there's no toast on top.
    expect(screen.queryByRole('status')).not.toHaveTextContent(title)
  })
})

describe('a guest', () => {
  const guest = (options: Options = {}, path?: string) => open({ signedIn: false, ...options }, path)
  const startPanel = () => screen.queryByRole('dialog')
  const noCrumb = () => expect(screen.queryByRole('link', { name: 'All banks' })).not.toBeInTheDocument()

  async function logIn(user: ReturnType<typeof renderApp>['user']) {
    await user.type(await screen.findByLabelText('Email'), 'ana@example.com')
    await user.type(screen.getByLabelText('Password'), 'password123')
    await user.click(button('Log in'))
  }

  it('sees the preview without logging in', async () => {
    const { router } = guest()
    await heading('Philippine History')

    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
    expect(main()).toHaveTextContent('Shared by Marco · 3 questions · 2 objective · 1 enumeration')
    expect(within(main()).getAllByRole('listitem')).toHaveLength(3)
    expect(main()).toHaveTextContent(
      'You’re a guest, so you can take this test without an account. Your score won’t be saved, and voice answers need an account.',
    )
    expect(main()).not.toHaveTextContent('A saved copy')
    expect(button('Take a test')).toBeEnabled()
    expect(button('Log in to save a copy')).toBeEnabled()
    noButton(/^Save/)
    noCrumb()
  })

  it.each([
    ['desktop', undefined],
    ['phone', PHONE_WIDTH],
  ])('has only the logo, the Guest pill, the language and the way to log in, on %s', async (_, width) => {
    if (width) setScreenWidth(width)
    guest()
    await heading('Philippine History')

    const header = screen.getByRole('banner')
    expect(header).toHaveTextContent('SmartMock')
    expect(within(header).getByText('Guest')).toBeInTheDocument()
    expect(within(header).getByRole('group', { name: 'App language' })).toBeInTheDocument()
    expect(within(header).getByRole('button', { name: 'Log in or sign up' })).toBeInTheDocument()
    // The logo isn't a link.
    expect(within(header).queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    noButton('Account menu')
  })

  it('can read the preview in Tagalog', async () => {
    const { user } = guest()
    await heading('Philippine History')

    await user.click(button('Tagalog'))

    expect(button('Mag-log in para mag-save ng kopya')).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Bisita')
  })

  it('can’t be tested or saved with no Ready questions', async () => {
    guest({ replies: { [PREVIEW]: ok(aPreview({ questions: [] })) } })
    await heading('Philippine History')

    expect(button('Take a test')).toBeDisabled()
    expect(button('Log in to save a copy')).toBeDisabled()
    expect(button('Log in to save a copy')).toHaveAccessibleDescription('This bank has no Ready questions yet.')
  })

  it('logs in from the header, on the Log in tab', async () => {
    setScreenWidth(PHONE_WIDTH)
    const { user, router } = guest()
    await heading('Philippine History')

    await user.click(button('Log in or sign up'))

    expect(await screen.findByRole('dialog', { name: 'Welcome back' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('')
  })

  it('logs in to save a copy, and comes back', async () => {
    const { api, user, router } = guest()
    await heading('Philippine History')

    await user.click(button('Log in to save a copy'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe('?next=%2Fs%2FK7QX4M2P')
    await logIn(user)

    expect(await screen.findByRole('button', { name: 'Save a copy to my banks' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
    expect(screen.queryByRole('heading', { name: homeHeading })).not.toBeInTheDocument()
    expect(asked(api)).not.toContain(COPY)
  })

  it.each([
    ['dead', dead, 'This code doesn’t work.'],
    ['blocked', blocked(600), 'Too many codes didn’t work.'],
  ])('can only go back to the start page from a %s code', async (_, reply, title) => {
    setScreenWidth(PHONE_WIDTH)
    const { user, router } = guest({ replies: { [PREVIEW]: reply } })
    await heading(title)
    noCrumb()

    await user.click(button('Back to the start page'))

    expect(await screen.findByRole('button', { name: 'Log in or sign up' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(startPanel()).not.toBeInTheDocument()
  })

  it('isn’t offered the start page when signed in', async () => {
    open({ replies: { [PREVIEW]: dead } })
    await heading('This code doesn’t work.')

    noButton('Back to the start page')
  })

  it('can try again when the preview would not load', async () => {
    guest({ replies: { [PREVIEW]: problem(429, 'rate_limited') } })

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
    noCrumb()
  })
})

describe('leaving an account on a preview', () => {
  it('goes to the start page after Log out', async () => {
    setScreenWidth(PHONE_WIDTH)
    const { user, router } = open()
    await heading('Philippine History')

    await user.click(button('Account menu'))
    await user.click(button('Log out'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe('')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('goes to log in and back when the session has ended', async () => {
    const { user, router } = open({ replies: { [COPY]: problem(401) } })
    await heading('Philippine History')

    await user.click(button('Save a copy to my banks'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe('?next=%2Fs%2FK7QX4M2P')
  })

  it.each([
    ['logging out', {}],
    ['a session ending', { 'GET /api/me/progress': problem(401) }],
  ])('still opens a code as a guest after %s elsewhere', async (how, replies) => {
    const { api, user, router } = open({ replies }, '/')
    if (how === 'logging out') {
      await screen.findByRole('heading', { name: homeHeading })
      await user.click(button('Account menu'))
      await user.click(button('Log out'))
    }
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    api.signedIn = false

    await user.type(await screen.findByLabelText('Share code'), 'k7qx4m2p')
    await user.click(button('Open test'))

    expect(await heading('Philippine History')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
    expect(screen.getByRole('banner')).toHaveTextContent('Guest')
  })
})
