import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi, homeHeading, problem, renderApp } from '../../test/app'
import { DESKTOP, PHONE_WIDTH, setScreenWidth } from '../../test/screen'
import { aPreview } from '../../test/shares'

const alertText = () => screen.getByRole('alert').textContent

describe('log in and sign up on desktop', () => {
  it('keeps the form on the page', async () => {
    fakeApi()
    renderApp('/login')

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Log in or sign up' })).not.toBeInTheDocument()
  })

  it('checks the sign up fields one at a time, in order', async () => {
    const api = fakeApi()
    const { user } = renderApp('/signup')
    const submit = await screen.findByRole('button', { name: 'Create account' })

    await user.click(submit)
    expect(alertText()).toBe('Enter your name.')

    await user.type(screen.getByLabelText('Name'), 'Ana')
    await user.click(submit)
    expect(alertText()).toBe('Enter a valid email address.')

    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await user.click(submit)
    expect(alertText()).toBe('Use a password with at least 8 characters.')

    await user.type(screen.getByLabelText('Password'), 'password1')
    await user.click(submit)
    expect(alertText()).toBe('Enter your birthdate.')

    fireEvent.change(screen.getByLabelText('Birthdate'), { target: { value: `${new Date().getFullYear() - 10}-01-01` } })
    await user.click(submit)
    expect(alertText()).toBe('You need to be at least 13 years old to use SmartMock.')

    expect(screen.getByLabelText('Name')).toHaveValue('Ana')
    expect(api.calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('signs up and goes Home', async () => {
    const api = fakeApi()
    const { user, router } = renderApp('/signup')

    await user.type(await screen.findByLabelText('Name'), '  Ana Reyes ')
    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await user.type(screen.getByLabelText('Password'), 'password1')
    fireEvent.change(screen.getByLabelText('Birthdate'), { target: { value: '2008-06-12' } })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { name: homeHeading })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    expect(api.calls.find((c) => c.path === '/api/auth/register')?.body).toEqual({
      displayName: 'Ana Reyes',
      email: 'ana@example.com',
      password: 'password1',
      birthdate: '2008-06-12',
    })
  })

  it.each([
    [problem(409, 'email_taken'), 'An account with this email already exists. Log in instead.'],
    [problem(400, 'validation_failed', { birthdate: ['too_young'] }), 'You need to be at least 13 years old to use SmartMock.'],
    [problem(500, 'server_error'), 'Something went wrong. Try again.'],
  ])('shows what the server refused', async (reply, text) => {
    fakeApi({ replies: { 'POST /api/auth/register': reply } })
    const { user } = renderApp('/signup')

    await user.type(await screen.findByLabelText('Name'), 'Ana')
    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await user.type(screen.getByLabelText('Password'), 'password1')
    fireEvent.change(screen.getByLabelText('Birthdate'), { target: { value: '2008-06-12' } })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(text)
  })

  it('says when the password is wrong, and keeps what was typed', async () => {
    fakeApi({ replies: { 'POST /api/auth/login': problem(401, 'login_failed') } })
    const { user, router } = renderApp('/login?next=%2Fbanks')

    await user.type(await screen.findByLabelText('Email'), 'ana@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('That email and password don’t match.')
    expect(screen.getByLabelText('Email')).toHaveValue('ana@example.com')
    expect(router.state.location.search).toBe('?next=%2Fbanks')
  })

  it('clears the fields and the error when switching tabs', async () => {
    fakeApi()
    const { user, router } = renderApp('/login?next=%2Fbanks')

    await user.type(await screen.findByLabelText('Email'), 'ana')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    await user.click(screen.getByRole('tab', { name: 'Sign up' }))

    expect(await screen.findByRole('heading', { name: 'Make your account' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/signup')
    expect(router.state.location.search).toBe('?next=%2Fbanks')
  })

  it.each([
    [false, '/login'],
    [true, '/login?next=%2Fbanks'],
  ])('logs in, sending keepLoggedIn %s', async (keep, path) => {
    const api = fakeApi()
    const { user, router } = renderApp(path)

    await user.type(await screen.findByLabelText('Email'), 'ana@example.com')
    await user.type(screen.getByLabelText('Password'), 'password1')
    const box = screen.getByRole('checkbox', { name: 'Keep me logged in' })
    expect(box).not.toBeChecked()
    if (keep) await user.click(box)
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(router.state.location.pathname).toBe(keep ? '/banks' : '/'))
    expect(api.calls.find((c) => c.path === '/api/auth/login')?.body).toMatchObject({ keepLoggedIn: keep })
    // The token from before logging in is replaced.
    const afterLogin = api.calls.slice(api.calls.findIndex((c) => c.path === '/api/auth/login') + 1)
    expect(afterLogin.some((c) => c.path === '/api/auth/antiforgery')).toBe(true)
  })

  it('ignores a next address on another site', async () => {
    fakeApi({ signedIn: true })
    const { router } = renderApp('/login?next=%2F%2Fevil.example')

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })
})

describe('the share-code box', () => {
  const PREVIEW = 'GET /api/shared/K7QX4M2P'
  const replies = { [PREVIEW]: { status: 200, body: aPreview() } }
  const box = () => screen.findByRole('region', { name: 'Got a share code?' })

  it.each([
    ['the desktop page', DESKTOP],
    ['the phone start page', PHONE_WIDTH],
  ])('is on %s', async (_, width) => {
    setScreenWidth(width)
    fakeApi()
    renderApp('/')

    const section = await box()
    expect(section).toHaveTextContent('Take a classmate’s test without an account.')
    expect(section).toHaveTextContent('Guests answer by typing or tapping, and results aren’t saved.')
    expect(within(section).getByLabelText('Share code')).toHaveAttribute('placeholder', 'XXXX-XXXX')
    expect(within(section).getByRole('button', { name: 'Open test' })).toBeEnabled()
  })

  it.each(['k7qx 4m2p', 'https://smartmock.app/s/K7QX4M2P?fbclid=abc'])('opens %s as a guest', async (typed) => {
    setScreenWidth(PHONE_WIDTH)
    fakeApi({ replies })
    const { user, router } = renderApp('/')

    await user.type(within(await box()).getByLabelText('Share code'), typed)
    await user.click(screen.getByRole('button', { name: 'Open test' }))

    expect(await screen.findByRole('heading', { name: 'Philippine History' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
    expect(screen.getByRole('banner')).toHaveTextContent('Guest')
  })

  it('says what a code looks like, without asking the server', async () => {
    const api = fakeApi()
    const { user, router } = renderApp('/login')

    await user.type(within(await box()).getByLabelText('Share code'), 'abc')
    await user.click(screen.getByRole('button', { name: 'Open test' }))

    expect(alertText()).toBe('Enter the 8-character code, like K7QX-4M2P.')
    expect(router.state.location.pathname).toBe('/login')
    expect(api.calls.some((c) => c.path.startsWith('/api/shared/'))).toBe(false)
  })

  // What global.css hides the start page's bottom bar by.
  it('sits on the start page above its bottom bar, under the names the style looks for', async () => {
    setScreenWidth(PHONE_WIDTH)
    fakeApi()
    renderApp('/')

    const section = await box()
    const bar = screen.getByRole('button', { name: 'Log in or sign up' }).parentElement!
    expect(section).toHaveClass('guest-box')
    expect(bar).toHaveClass('landing-bar')
    expect(bar.parentElement).toHaveClass('landing')
    expect(bar.parentElement).toContainElement(section)
  })
})

describe('the phone start page', () => {
  beforeEach(() => setScreenWidth(PHONE_WIDTH))

  const startButton = () => screen.findByRole('button', { name: 'Log in or sign up' })
  const panel = () => screen.queryByRole('dialog')

  it('shows with the panel closed on a first visit to the site', async () => {
    fakeApi()
    const { router } = renderApp('/')

    expect(await startButton()).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(panel()).not.toBeInTheDocument()
  })

  it('opens the panel on Log in, with the title focused', async () => {
    fakeApi()
    const { user } = renderApp('/')

    await user.click(await startButton())

    const dialog = screen.getByRole('dialog', { name: 'Welcome back' })
    expect(within(dialog).getByRole('tab', { name: 'Log in' })).toHaveAttribute('aria-selected', 'true')
    expect(within(dialog).getByRole('heading', { name: 'Welcome back' })).toHaveFocus()
    expect(document.documentElement.style.overflow).toBe('hidden')
  })

  it('opens /signup on the Sign up tab', async () => {
    fakeApi()
    renderApp('/signup')

    expect(await screen.findByRole('dialog', { name: 'Make your account' })).toBeInTheDocument()
  })

  it('opens the panel for a signed-out visit to a signed-in page', async () => {
    fakeApi()
    const { router } = renderApp('/banks')

    expect(await screen.findByRole('dialog', { name: 'Welcome back' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?next=%2Fbanks')
  })

  it.each([
    ['the × button', (dialog: HTMLElement) => fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))],
    ['Escape', (dialog: HTMLElement) => (dialog as HTMLDialogElement).close()],
    [
      'a tap on the dimmed page',
      (dialog: HTMLElement) => {
        fireEvent.pointerDown(dialog)
        fireEvent.click(dialog)
      },
    ],
  ])('closes with %s and gives focus back to the button', async (_, close) => {
    fakeApi()
    renderApp('/login')
    const dialog = await screen.findByRole('dialog')

    close(dialog)

    await waitFor(() => expect(panel()).not.toBeInTheDocument())
    const opener = await startButton()
    // Focus goes back just after the panel leaves the page.
    await waitFor(() => expect(opener).toHaveFocus())
    expect(document.documentElement.style.overflow).toBe('')
  })

  it('stays open when a press that began inside ends outside', async () => {
    fakeApi()
    renderApp('/login')
    const dialog = await screen.findByRole('dialog')

    fireEvent.pointerDown(within(dialog).getByLabelText('Email'))
    fireEvent.click(dialog)

    expect(panel()).toBeInTheDocument()
  })

  it('closes when the window widens, showing the desktop page on the same tab', async () => {
    fakeApi()
    renderApp('/signup')
    await screen.findByRole('dialog')

    setScreenWidth(DESKTOP)

    expect(panel()).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Make your account' })).toBeInTheDocument()

    setScreenWidth(PHONE_WIDTH)
    expect(panel()).not.toBeInTheDocument()
  })
})
